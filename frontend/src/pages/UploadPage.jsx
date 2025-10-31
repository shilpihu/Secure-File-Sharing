import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Lock, Share2, Clock, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { generateKey, exportKey, encryptFile, formatFileSize } from '@/utils/crypto';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function UploadPage() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [encrypting, setEncrypting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState(null);
  const [encryptionKey, setEncryptionKey] = useState('');
  const [copiedField, setCopiedField] = useState('');
  const [expiryHours, setExpiryHours] = useState(24);
  const [dragOver, setDragOver] = useState(false);

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setUploadResult(null);
      setEncryptionKey('');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      setFile(droppedFile);
      setUploadResult(null);
      setEncryptionKey('');
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error('Please select a file first');
      return;
    }

    try {
      setEncrypting(true);
      setProgress(20);

      // Generate encryption key
      const key = await generateKey();
      const keyString = await exportKey(key);
      setEncryptionKey(keyString);
      setProgress(40);

      // Encrypt file
      const { encryptedData } = await encryptFile(file, key);
      setProgress(60);

      setEncrypting(false);
      setUploading(true);

      // Upload encrypted file
      const formData = new FormData();
      formData.append('file', encryptedData, file.name);

      const response = await axios.post(
        `${API}/upload?expiry_hours=${expiryHours}`,
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (progressEvent) => {
            const percentCompleted = Math.round(
              60 + (progressEvent.loaded / progressEvent.total) * 40
            );
            setProgress(percentCompleted);
          },
        }
      );

      setProgress(100);
      setUploading(false);

      setUploadResult({
        fileId: response.data.file_id,
        token: response.data.token,
        shareUrl: `${window.location.origin}${response.data.share_url}`,
        expiryTime: response.data.expiry_time,
      });

      toast.success('File encrypted and uploaded successfully!');
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload file. Please try again.');
      setEncrypting(false);
      setUploading(false);
      setProgress(0);
    }
  };

  const copyToClipboard = async (text, field) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast.success('Copied to clipboard!');
      setTimeout(() => setCopiedField(''), 2000);
    } catch (error) {
      // Fallback for clipboard permission issues
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        setCopiedField(field);
        toast.success('Copied to clipboard!');
        setTimeout(() => setCopiedField(''), 2000);
      } catch (err) {
        toast.error('Failed to copy. Please copy manually.');
      }
      document.body.removeChild(textArea);
    }
  };

  const resetForm = () => {
    setFile(null);
    setUploadResult(null);
    setEncryptionKey('');
    setProgress(0);
    setExpiryHours(24);
  };

  return (
    <div className="page-container">
      <div className="max-w-4xl w-full space-y-8 fade-in">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="p-4 bg-gradient-to-br from-sky-100 to-cyan-100 rounded-2xl">
              <Lock className="w-12 h-12 text-sky-600" />
            </div>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900">
            Secure File Sharing
          </h1>
          <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto">
            End-to-end encrypted file sharing with zero-knowledge security.
            Your files are encrypted in your browser before upload.
          </p>
        </div>

        {/* Upload Card */}
        <Card className="card" data-testid="upload-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="w-5 h-5 text-sky-600" />
              Upload & Encrypt File
            </CardTitle>
            <CardDescription>
              Select a file to encrypt and generate a secure share link
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {!uploadResult ? (
              <>
                {/* File Upload Zone */}
                <div
                  className={`upload-zone rounded-xl p-12 text-center cursor-pointer ${
                    dragOver ? 'dragover' : ''
                  }`}
                  onClick={() => document.getElementById('file-input').click()}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  data-testid="file-upload-zone"
                >
                  <Upload className="w-16 h-16 mx-auto mb-4 text-sky-600" />
                  <p className="text-lg font-medium text-gray-900 mb-2">
                    {file ? file.name : 'Drop your file here or click to browse'}
                  </p>
                  <p className="text-sm text-gray-500">
                    {file ? formatFileSize(file.size) : 'Any file type supported'}
                  </p>
                  <input
                    id="file-input"
                    type="file"
                    className="hidden"
                    onChange={handleFileSelect}
                    data-testid="file-input"
                  />
                </div>

                {/* Expiry Settings */}
                <div className="space-y-2">
                  <Label htmlFor="expiry">Link Expiry Time (hours)</Label>
                  <Input
                    id="expiry"
                    type="number"
                    min="1"
                    max="168"
                    value={expiryHours}
                    onChange={(e) => setExpiryHours(parseInt(e.target.value))}
                    data-testid="expiry-input"
                  />
                  <p className="text-sm text-gray-500">
                    Link will expire in {expiryHours} hours (max 7 days)
                  </p>
                </div>

                {/* Progress Bar */}
                {(encrypting || uploading) && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">
                        {encrypting ? 'Encrypting...' : 'Uploading...'}
                      </span>
                      <span className="text-sky-600 font-medium">{progress}%</span>
                    </div>
                    <Progress value={progress} data-testid="upload-progress" />
                  </div>
                )}

                {/* Upload Button */}
                <Button
                  className="w-full btn-primary"
                  size="lg"
                  onClick={handleUpload}
                  disabled={!file || encrypting || uploading}
                  data-testid="upload-button"
                >
                  <Lock className="w-4 h-4 mr-2" />
                  Encrypt & Upload
                </Button>
              </>
            ) : (
              <>
                {/* Success Result */}
                <div className="space-y-6">
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                    <Check className="w-12 h-12 text-green-600 mx-auto mb-2" />
                    <p className="text-lg font-medium text-green-900">
                      File Encrypted & Uploaded Successfully!
                    </p>
                  </div>

                  {/* Encryption Key */}
                  <div className="space-y-2">
                    <Label className="text-red-600 font-semibold flex items-center gap-2">
                      <Lock className="w-4 h-4" />
                      Encryption Key (CRITICAL - Save This!)
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        value={encryptionKey}
                        readOnly
                        className="font-mono text-sm"
                        data-testid="encryption-key-display"
                      />
                      <Button
                        onClick={() => copyToClipboard(encryptionKey, 'key')}
                        variant="outline"
                        data-testid="copy-key-button"
                      >
                        {copiedField === 'key' ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                    <p className="text-sm text-red-600">
                      ⚠️ This key is required to decrypt the file. It will NOT be shown again!
                    </p>
                  </div>

                  {/* Share Link */}
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                      <Share2 className="w-4 h-4" />
                      Share Link
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        value={uploadResult.shareUrl}
                        readOnly
                        data-testid="share-link-display"
                      />
                      <Button
                        onClick={() => copyToClipboard(uploadResult.shareUrl, 'link')}
                        variant="outline"
                        data-testid="copy-link-button"
                      >
                        {copiedField === 'link' ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Expiry Info */}
                  <div className="info-card">
                    <div className="flex items-start gap-3">
                      <Clock className="w-5 h-5 text-sky-600 mt-0.5" />
                      <div>
                        <p className="font-medium text-gray-900">Link Expires:</p>
                        <p className="text-sm text-gray-600">
                          {new Date(uploadResult.expiryTime).toLocaleString()}
                        </p>
                        <p className="text-sm text-gray-600 mt-2">
                          Maximum 3 downloads allowed
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3">
                    <Button
                      className="flex-1 btn-primary"
                      onClick={() =>
                        navigate('/dashboard', {
                          state: { fileId: uploadResult.fileId, token: uploadResult.token },
                        })
                      }
                      data-testid="view-dashboard-button"
                    >
                      View File Details
                    </Button>
                    <Button
                      className="flex-1 btn-secondary"
                      onClick={resetForm}
                      data-testid="upload-another-button"
                    >
                      Upload Another
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Info Cards */}
        <div className="grid md:grid-cols-3 gap-4">
          <Card className="card">
            <CardContent className="pt-6">
              <Lock className="w-10 h-10 text-sky-600 mb-3" />
              <h3 className="font-semibold text-gray-900 mb-2">Zero-Knowledge</h3>
              <p className="text-sm text-gray-600">
                Files encrypted in your browser. We never see your data.
              </p>
            </CardContent>
          </Card>
          <Card className="card">
            <CardContent className="pt-6">
              <Clock className="w-10 h-10 text-sky-600 mb-3" />
              <h3 className="font-semibold text-gray-900 mb-2">Time-Limited</h3>
              <p className="text-sm text-gray-600">
                Links automatically expire after your chosen time.
              </p>
            </CardContent>
          </Card>
          <Card className="card">
            <CardContent className="pt-6">
              <Share2 className="w-10 h-10 text-sky-600 mb-3" />
              <h3 className="font-semibold text-gray-900 mb-2">Secure Sharing</h3>
              <p className="text-sm text-gray-600">
                Share encrypted files safely with download limits.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}