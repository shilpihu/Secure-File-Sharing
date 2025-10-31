import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { Download, Lock, AlertTriangle, Clock, XCircle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { formatFileSize } from '@/utils/crypto';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function DownloadPage() {
  const { fileId } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('t');
  const navigate = useNavigate();

  const [fileInfo, setFileInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchFileInfo();
  }, [fileId, token]);

  const fetchFileInfo = async () => {
    if (!fileId || !token) {
      setError('Invalid download link');
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${API}/file/${fileId}/info?token=${token}`);
      setFileInfo(response.data);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching file info:', err);
      setError(err.response?.data?.detail || 'Failed to fetch file information');
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      setDownloading(true);
      const response = await axios.get(`${API}/download/${fileId}?t=${token}`, {
        responseType: 'blob',
      });

      // Download encrypted file
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileInfo.encrypted_filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success('Encrypted file downloaded! Now decrypt it with your key.');
      
      // Navigate to decrypt page after download
      setTimeout(() => {
        navigate('/decrypt');
      }, 2000);
    } catch (err) {
      console.error('Download error:', err);
      toast.error(err.response?.data?.detail || 'Failed to download file');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <Card className="max-w-2xl w-full card">
          <CardContent className="pt-6 text-center">
            <div className="animate-spin w-12 h-12 border-4 border-sky-600 border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="text-gray-600">Loading file information...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <div className="max-w-2xl w-full space-y-6 fade-in">
          <Card className="card border-red-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-600">
                <XCircle className="w-6 h-6" />
                Download Failed
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
              <Button
                className="w-full mt-4 btn-secondary"
                onClick={() => navigate('/')}
                data-testid="back-home-button"
              >
                Go to Home
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const isExpired = fileInfo.expired || new Date(fileInfo.expiry_time) < new Date();
  const isRevoked = fileInfo.revoked;
  const limitReached = fileInfo.download_count >= fileInfo.max_downloads;
  const canDownload = !isExpired && !isRevoked && !limitReached;

  return (
    <div className="page-container">
      <div className="max-w-2xl w-full space-y-6 fade-in">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="p-4 bg-gradient-to-br from-sky-100 to-cyan-100 rounded-2xl">
              <Download className="w-12 h-12 text-sky-600" />
            </div>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900">Download File</h1>
        </div>

        {/* File Info Card */}
        <Card className="card" data-testid="download-card">
          <CardHeader>
            <CardTitle>File Information</CardTitle>
            <CardDescription>Encrypted file ready for download</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* File Details */}
            <div className="space-y-3">
              <div className="flex justify-between py-3 border-b">
                <span className="text-gray-600">Filename:</span>
                <span className="font-medium text-gray-900">{fileInfo.encrypted_filename}</span>
              </div>
              <div className="flex justify-between py-3 border-b">
                <span className="text-gray-600">Size:</span>
                <span className="font-medium text-gray-900">
                  {formatFileSize(fileInfo.original_size)}
                </span>
              </div>
              <div className="flex justify-between py-3 border-b">
                <span className="text-gray-600">Downloads:</span>
                <span className="font-medium text-gray-900">
                  {fileInfo.download_count} / {fileInfo.max_downloads}
                </span>
              </div>
              <div className="flex justify-between py-3 border-b">
                <span className="text-gray-600">Expires:</span>
                <span className="font-medium text-gray-900">
                  {new Date(fileInfo.expiry_time).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Status Badge */}
            <div className="flex justify-center">
              {canDownload ? (
                <span className="status-badge status-active" data-testid="status-active">
                  <CheckCircle className="w-4 h-4" />
                  Available for Download
                </span>
              ) : isRevoked ? (
                <span className="status-badge status-revoked" data-testid="status-revoked">
                  <XCircle className="w-4 h-4" />
                  Access Revoked
                </span>
              ) : isExpired ? (
                <span className="status-badge status-expired" data-testid="status-expired">
                  <Clock className="w-4 h-4" />
                  Link Expired
                </span>
              ) : (
                <span className="status-badge status-expired">
                  <AlertTriangle className="w-4 h-4" />
                  Download Limit Reached
                </span>
              )}
            </div>

            {/* Warning */}
            <Alert>
              <Lock className="h-4 w-4" />
              <AlertDescription>
                This file is encrypted. You will need the encryption key to decrypt it after
                download.
              </AlertDescription>
            </Alert>

            {/* Download Button */}
            <Button
              className="w-full btn-primary"
              size="lg"
              onClick={handleDownload}
              disabled={!canDownload || downloading}
              data-testid="download-file-button"
            >
              <Download className="w-4 h-4 mr-2" />
              {downloading ? 'Downloading...' : 'Download Encrypted File'}
            </Button>

            {/* Navigation */}
            <div className="flex gap-3">
              <Button
                className="flex-1 btn-secondary"
                onClick={() => navigate('/decrypt')}
                data-testid="go-decrypt-button"
              >
                Go to Decrypt Page
              </Button>
              <Button
                className="flex-1 btn-secondary"
                onClick={() => navigate('/')}
                data-testid="go-home-button"
              >
                Upload New File
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}