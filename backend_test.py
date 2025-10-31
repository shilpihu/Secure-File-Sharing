#!/usr/bin/env python3
"""
Backend API Testing for Secure File Encryption & Sharing App
Tests all endpoints: upload, download, file info, and revoke
"""

import requests
import sys
import json
import time
from datetime import datetime
from pathlib import Path
import tempfile
import os

class SecureFileAPITester:
    def __init__(self, base_url="https://securefileshare.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        
    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        })
        
    def test_api_root(self):
        """Test API root endpoint"""
        try:
            response = requests.get(f"{self.api_url}/", timeout=10)
            success = response.status_code == 200
            details = f"Status: {response.status_code}"
            if success:
                data = response.json()
                details += f", Message: {data.get('message', 'No message')}"
            self.log_test("API Root Endpoint", success, details)
            return success
        except Exception as e:
            self.log_test("API Root Endpoint", False, str(e))
            return False
    
    def test_file_upload(self):
        """Test file upload endpoint"""
        try:
            # Create a test file
            test_content = b"This is a test file for encryption and sharing."
            
            with tempfile.NamedTemporaryFile(delete=False, suffix='.txt') as temp_file:
                temp_file.write(test_content)
                temp_file_path = temp_file.name
            
            try:
                # Upload the file
                with open(temp_file_path, 'rb') as f:
                    files = {'file': ('test_file.txt', f, 'text/plain')}
                    response = requests.post(
                        f"{self.api_url}/upload?expiry_hours=24",
                        files=files,
                        timeout=30
                    )
                
                success = response.status_code == 200
                if success:
                    data = response.json()
                    required_fields = ['file_id', 'token', 'share_url', 'expiry_time']
                    missing_fields = [field for field in required_fields if field not in data]
                    
                    if missing_fields:
                        success = False
                        details = f"Missing fields: {missing_fields}"
                    else:
                        details = f"File ID: {data['file_id'][:8]}..., Token: {data['token'][:8]}..."
                        # Store for later tests
                        self.test_file_id = data['file_id']
                        self.test_token = data['token']
                        self.test_share_url = data['share_url']
                else:
                    details = f"Status: {response.status_code}, Response: {response.text[:200]}"
                
                self.log_test("File Upload", success, details)
                return success, data if success else {}
                
            finally:
                # Clean up temp file
                os.unlink(temp_file_path)
                
        except Exception as e:
            self.log_test("File Upload", False, str(e))
            return False, {}
    
    def test_file_info(self, file_id, token):
        """Test file info endpoint"""
        try:
            response = requests.get(
                f"{self.api_url}/file/{file_id}/info?token={token}",
                timeout=10
            )
            
            success = response.status_code == 200
            if success:
                data = response.json()
                required_fields = ['file_id', 'encrypted_filename', 'original_size', 
                                 'created_at', 'expiry_time', 'download_count', 
                                 'max_downloads', 'revoked', 'expired']
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    success = False
                    details = f"Missing fields: {missing_fields}"
                else:
                    details = f"Filename: {data['encrypted_filename']}, Downloads: {data['download_count']}/{data['max_downloads']}"
            else:
                details = f"Status: {response.status_code}, Response: {response.text[:200]}"
            
            self.log_test("File Info", success, details)
            return success, data if success else {}
            
        except Exception as e:
            self.log_test("File Info", False, str(e))
            return False, {}
    
    def test_file_download(self, file_id, token):
        """Test file download endpoint"""
        try:
            response = requests.get(
                f"{self.api_url}/download/{file_id}?t={token}",
                timeout=30
            )
            
            success = response.status_code == 200
            if success:
                content_length = len(response.content)
                content_type = response.headers.get('content-type', 'unknown')
                details = f"Downloaded {content_length} bytes, Type: {content_type}"
            else:
                details = f"Status: {response.status_code}, Response: {response.text[:200]}"
            
            self.log_test("File Download", success, details)
            return success
            
        except Exception as e:
            self.log_test("File Download", False, str(e))
            return False
    
    def test_file_revoke(self, file_id, token):
        """Test file revoke endpoint"""
        try:
            response = requests.post(
                f"{self.api_url}/revoke/{file_id}?token={token}",
                timeout=10
            )
            
            success = response.status_code == 200
            if success:
                data = response.json()
                if data.get('success'):
                    details = f"Message: {data.get('message', 'Revoked successfully')}"
                else:
                    success = False
                    details = "Revoke response indicates failure"
            else:
                details = f"Status: {response.status_code}, Response: {response.text[:200]}"
            
            self.log_test("File Revoke", success, details)
            return success
            
        except Exception as e:
            self.log_test("File Revoke", False, str(e))
            return False
    
    def test_invalid_token(self, file_id):
        """Test security with invalid token"""
        try:
            invalid_token = "invalid_token_12345"
            response = requests.get(
                f"{self.api_url}/file/{file_id}/info?token={invalid_token}",
                timeout=10
            )
            
            # Should return 403 for invalid token
            success = response.status_code == 403
            details = f"Status: {response.status_code} (expected 403)"
            
            self.log_test("Invalid Token Security", success, details)
            return success
            
        except Exception as e:
            self.log_test("Invalid Token Security", False, str(e))
            return False
    
    def test_nonexistent_file(self):
        """Test with non-existent file ID"""
        try:
            fake_file_id = "00000000-0000-0000-0000-000000000000"
            fake_token = "fake_token"
            response = requests.get(
                f"{self.api_url}/file/{fake_file_id}/info?token={fake_token}",
                timeout=10
            )
            
            # Should return 404 for non-existent file
            success = response.status_code == 404
            details = f"Status: {response.status_code} (expected 404)"
            
            self.log_test("Non-existent File", success, details)
            return success
            
        except Exception as e:
            self.log_test("Non-existent File", False, str(e))
            return False
    
    def test_download_after_revoke(self, file_id, token):
        """Test that download fails after revoke"""
        try:
            response = requests.get(
                f"{self.api_url}/download/{file_id}?t={token}",
                timeout=10
            )
            
            # Should return 403 for revoked file
            success = response.status_code == 403
            details = f"Status: {response.status_code} (expected 403 for revoked file)"
            
            self.log_test("Download After Revoke", success, details)
            return success
            
        except Exception as e:
            self.log_test("Download After Revoke", False, str(e))
            return False
    
    def run_all_tests(self):
        """Run complete test suite"""
        print("🚀 Starting Secure File API Tests")
        print(f"📍 Testing API at: {self.api_url}")
        print("=" * 60)
        
        # Test 1: API Root
        if not self.test_api_root():
            print("❌ API is not accessible. Stopping tests.")
            return False
        
        # Test 2: File Upload
        upload_success, upload_data = self.test_file_upload()
        if not upload_success:
            print("❌ File upload failed. Cannot continue with dependent tests.")
            return False
        
        file_id = upload_data['file_id']
        token = upload_data['token']
        
        # Test 3: File Info
        self.test_file_info(file_id, token)
        
        # Test 4: File Download
        self.test_file_download(file_id, token)
        
        # Test 5: Security Tests
        self.test_invalid_token(file_id)
        self.test_nonexistent_file()
        
        # Test 6: File Revoke
        self.test_file_revoke(file_id, token)
        
        # Test 7: Download after revoke (should fail)
        self.test_download_after_revoke(file_id, token)
        
        # Print Summary
        print("=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return True
        else:
            print(f"⚠️  {self.tests_run - self.tests_passed} tests failed")
            return False

def main():
    """Main test runner"""
    tester = SecureFileAPITester()
    
    try:
        success = tester.run_all_tests()
        
        # Save detailed results
        results = {
            "timestamp": datetime.now().isoformat(),
            "total_tests": tester.tests_run,
            "passed_tests": tester.tests_passed,
            "success_rate": f"{(tester.tests_passed/tester.tests_run)*100:.1f}%" if tester.tests_run > 0 else "0%",
            "test_details": tester.test_results
        }
        
        # Write results to file
        with open('/app/backend_test_results.json', 'w') as f:
            json.dump(results, f, indent=2)
        
        print(f"\n📄 Detailed results saved to: /app/backend_test_results.json")
        
        return 0 if success else 1
        
    except KeyboardInterrupt:
        print("\n⏹️  Tests interrupted by user")
        return 1
    except Exception as e:
        print(f"\n💥 Unexpected error: {str(e)}")
        return 1

if __name__ == "__main__":
    sys.exit(main())