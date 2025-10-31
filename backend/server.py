from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException, Query
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import secrets
import shutil

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create uploads directory
UPLOADS_DIR = ROOT_DIR / 'uploads'
UPLOADS_DIR.mkdir(exist_ok=True)

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Define Models
class AuditLog(BaseModel):
    timestamp: datetime
    action: str
    ip_address: Optional[str] = None

class FileMetadata(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    file_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    encrypted_filename: str
    original_size: int
    storage_path: str
    token: str
    expiry_time: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    download_count: int = 0
    max_downloads: int = 3
    revoked: bool = False
    audit_log: List[dict] = []

class FileUploadResponse(BaseModel):
    file_id: str
    token: str
    share_url: str
    expiry_time: datetime

class FileInfoResponse(BaseModel):
    file_id: str
    encrypted_filename: str
    original_size: int
    created_at: datetime
    expiry_time: datetime
    download_count: int
    max_downloads: int
    revoked: bool
    expired: bool

class RevokeResponse(BaseModel):
    success: bool
    message: str

# Routes
@api_router.get("/")
async def root():
    return {"message": "Secure File Encryption & Sharing API"}

@api_router.post("/upload", response_model=FileUploadResponse)
async def upload_file(
    file: UploadFile = File(...),
    expiry_hours: int = Query(default=24, ge=1, le=168)
):
    """Upload encrypted file and generate share link"""
    try:
        # Generate unique file ID and token
        file_id = str(uuid.uuid4())
        token = secrets.token_urlsafe(32)
        
        # Save encrypted file to disk
        file_path = UPLOADS_DIR / f"{file_id}.enc"
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Get file size
        file_size = os.path.getsize(file_path)
        
        # Calculate expiry time
        expiry_time = datetime.now(timezone.utc) + timedelta(hours=expiry_hours)
        
        # Create metadata
        metadata = FileMetadata(
            file_id=file_id,
            encrypted_filename=file.filename,
            original_size=file_size,
            storage_path=str(file_path),
            token=token,
            expiry_time=expiry_time
        )
        
        # Save to database
        doc = metadata.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        doc['expiry_time'] = doc['expiry_time'].isoformat()
        
        await db.files.insert_one(doc)
        
        # Generate share URL (frontend will construct full URL)
        share_url = f"/download/{file_id}?t={token}"
        
        return FileUploadResponse(
            file_id=file_id,
            token=token,
            share_url=share_url,
            expiry_time=expiry_time
        )
    except Exception as e:
        logging.error(f"Upload error: {str(e)}")
        raise HTTPException(status_code=500, detail="File upload failed")

@api_router.get("/download/{file_id}")
async def download_file(file_id: str, t: str = Query(...)):
    """Download encrypted file with token validation"""
    try:
        # Find file metadata
        file_doc = await db.files.find_one({"file_id": file_id}, {"_id": 0})
        
        if not file_doc:
            raise HTTPException(status_code=404, detail="File not found")
        
        # Validate token
        if file_doc['token'] != t:
            raise HTTPException(status_code=403, detail="Invalid token")
        
        # Check if revoked
        if file_doc['revoked']:
            raise HTTPException(status_code=403, detail="Access has been revoked")
        
        # Check expiry
        expiry_time = datetime.fromisoformat(file_doc['expiry_time'])
        if datetime.now(timezone.utc) > expiry_time:
            raise HTTPException(status_code=403, detail="Link has expired")
        
        # Check download limit
        if file_doc['download_count'] >= file_doc['max_downloads']:
            raise HTTPException(status_code=403, detail="Download limit reached")
        
        # Update download count and audit log
        audit_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "action": "download",
            "ip_address": "unknown"
        }
        
        await db.files.update_one(
            {"file_id": file_id},
            {
                "$inc": {"download_count": 1},
                "$push": {"audit_log": audit_entry}
            }
        )
        
        # Return encrypted file
        file_path = Path(file_doc['storage_path'])
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="File not found on server")
        
        return FileResponse(
            path=file_path,
            filename=file_doc['encrypted_filename'],
            media_type="application/octet-stream"
        )
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Download error: {str(e)}")
        raise HTTPException(status_code=500, detail="Download failed")

@api_router.post("/revoke/{file_id}", response_model=RevokeResponse)
async def revoke_access(file_id: str, token: str = Query(...)):
    """Revoke access to a file"""
    try:
        # Find file and validate token
        file_doc = await db.files.find_one({"file_id": file_id}, {"_id": 0})
        
        if not file_doc:
            raise HTTPException(status_code=404, detail="File not found")
        
        if file_doc['token'] != token:
            raise HTTPException(status_code=403, detail="Invalid token")
        
        # Update revoked status
        await db.files.update_one(
            {"file_id": file_id},
            {"$set": {"revoked": True}}
        )
        
        return RevokeResponse(
            success=True,
            message="Access revoked successfully"
        )
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Revoke error: {str(e)}")
        raise HTTPException(status_code=500, detail="Revoke failed")

@api_router.get("/file/{file_id}/info", response_model=FileInfoResponse)
async def get_file_info(file_id: str, token: str = Query(...)):
    """Get file information"""
    try:
        file_doc = await db.files.find_one({"file_id": file_id}, {"_id": 0})
        
        if not file_doc:
            raise HTTPException(status_code=404, detail="File not found")
        
        if file_doc['token'] != token:
            raise HTTPException(status_code=403, detail="Invalid token")
        
        # Check if expired
        expiry_time = datetime.fromisoformat(file_doc['expiry_time'])
        expired = datetime.now(timezone.utc) > expiry_time
        
        return FileInfoResponse(
            file_id=file_doc['file_id'],
            encrypted_filename=file_doc['encrypted_filename'],
            original_size=file_doc['original_size'],
            created_at=datetime.fromisoformat(file_doc['created_at']),
            expiry_time=expiry_time,
            download_count=file_doc['download_count'],
            max_downloads=file_doc['max_downloads'],
            revoked=file_doc['revoked'],
            expired=expired
        )
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"File info error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to get file info")

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()