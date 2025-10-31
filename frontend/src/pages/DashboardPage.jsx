import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FileText, Clock, Download, XCircle, AlertTriangle, CheckCircle, Trash2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { formatFileSize } from '@/utils/crypto';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function DashboardPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { fileId, token } = location.state || {};

  const [fileInfo, setFileInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState(false);

  useEffect(() => {
    if (!fileId || !token) {
      toast.error('No file information provided');
      navigate('/');
      return;
    }
    fetchFileInfo();
  }, [fileId, token]);

  const fetchFileInfo = async () => {
    try {
      const response = await axios.get(`${API}/file/${fileId}/info?token=${token}`);
      setFileInfo(response.data);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching file info:', err);
      toast.error('Failed to fetch file information');
      setLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (!window.confirm('Are you sure you want to revoke access to this file?')) {
      return;
    }

    try {
      setRevoking(true);
      await axios.post(`${API}/revoke/${fileId}?token=${token}`);
      toast.success('Access revoked successfully');
      fetchFileInfo();
    } catch (err) {
      console.error('Revoke error:', err);
      toast.error('Failed to revoke access');
    } finally {
      setRevoking(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <Card className="max-w-3xl w-full card">
          <CardContent className="pt-6 text-center">
            <div className="animate-spin w-12 h-12 border-4 border-sky-600 border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="text-gray-600">Loading file information...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!fileInfo) {
    return (
      <div className="page-container">
        <Card className="max-w-3xl w-full card">
          <CardContent className="pt-6 text-center">
            <AlertTriangle className="w-12 h-12 text-red-600 mx-auto mb-4" />
            <p className="text-gray-600 mb-4">Failed to load file information</p>
            <Button onClick={() => navigate('/')} data-testid="back-home-button">
              Go to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isExpired = fileInfo.expired || new Date(fileInfo.expiry_time) < new Date();
  const isRevoked = fileInfo.revoked;
  const limitReached = fileInfo.download_count >= fileInfo.max_downloads;
  const isActive = !isExpired && !isRevoked && !limitReached;

  return (
    <div className="page-container">
      <div className="max-w-4xl w-full space-y-6 fade-in">
        {/* Header */}
        <div className="text-center space-y-4">
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900">File Dashboard</h1>
          <p className="text-base sm:text-lg text-gray-600">Manage your shared file</p>
        </div>

        {/* Status Overview */}
        <Card className="card" data-testid="dashboard-card">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-sky-600" />
                  File Information
                </CardTitle>
                <CardDescription>Current status and details</CardDescription>
              </div>
              <div>
                {isActive ? (
                  <span className="status-badge status-active" data-testid="status-active">
                    <CheckCircle className="w-4 h-4" />
                    Active
                  </span>
                ) : isRevoked ? (
                  <span className="status-badge status-revoked" data-testid="status-revoked">
                    <XCircle className="w-4 h-4" />
                    Revoked
                  </span>
                ) : isExpired ? (
                  <span className="status-badge status-expired" data-testid="status-expired">
                    <Clock className="w-4 h-4" />
                    Expired
                  </span>
                ) : (
                  <span className="status-badge status-expired">
                    <AlertTriangle className="w-4 h-4" />
                    Limit Reached
                  </span>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* File Details */}
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Filename</p>
                  <p className="font-medium text-gray-900">{fileInfo.encrypted_filename}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">File Size</p>
                  <p className="font-medium text-gray-900">
                    {formatFileSize(fileInfo.original_size)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">File ID</p>
                  <p className="font-mono text-sm text-gray-900">{fileInfo.file_id}</p>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Created</p>
                  <p className="font-medium text-gray-900">
                    {new Date(fileInfo.created_at).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Expires</p>
                  <p className="font-medium text-gray-900">
                    {new Date(fileInfo.expiry_time).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Downloads</p>
                  <p className="font-medium text-gray-900">
                    {fileInfo.download_count} / {fileInfo.max_downloads}
                  </p>
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Download Progress</span>
                <span className="text-sky-600 font-medium">
                  {Math.round((fileInfo.download_count / fileInfo.max_downloads) * 100)}%
                </span>
              </div>
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{
                    width: `${(fileInfo.download_count / fileInfo.max_downloads) * 100}%`,
                  }}
                ></div>
              </div>
            </div>

            {/* Warnings */}
            {isRevoked && (
              <Alert variant="destructive">
                <XCircle className="h-4 w-4" />
                <AlertDescription>
                  Access to this file has been revoked. The download link is no longer valid.
                </AlertDescription>
              </Alert>
            )}

            {isExpired && !isRevoked && (
              <Alert variant="destructive">
                <Clock className="h-4 w-4" />
                <AlertDescription>
                  This link has expired and is no longer available for download.
                </AlertDescription>
              </Alert>
            )}

            {limitReached && !isRevoked && !isExpired && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Download limit has been reached. No more downloads are allowed.
                </AlertDescription>
              </Alert>
            )}

            {/* Actions */}
            <div className="flex gap-3">
              <Button
                className="flex-1 btn-danger"
                onClick={handleRevoke}
                disabled={isRevoked || revoking}
                data-testid="revoke-access-button"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                {revoking ? 'Revoking...' : 'Revoke Access'}
              </Button>
              <Button
                className="flex-1 btn-secondary"
                onClick={() => navigate('/')}
                data-testid="upload-new-file-button"
              >
                Upload New File
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Info Card */}
        <Card className="card">
          <CardHeader>
            <CardTitle>Security Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-gray-600">
              <div className="flex gap-3">
                <Lock className="w-5 h-5 text-sky-600 flex-shrink-0 mt-0.5" />
                <p>
                  <strong>End-to-End Encryption:</strong> Your file is encrypted before upload and
                  can only be decrypted with the encryption key.
                </p>
              </div>
              <div className="flex gap-3">
                <Clock className="w-5 h-5 text-sky-600 flex-shrink-0 mt-0.5" />
                <p>
                  <strong>Time-Limited Access:</strong> The download link automatically expires
                  after the specified time period.
                </p>
              </div>
              <div className="flex gap-3">
                <Download className="w-5 h-5 text-sky-600 flex-shrink-0 mt-0.5" />
                <p>
                  <strong>Download Limits:</strong> Each link has a maximum number of allowed
                  downloads to prevent unauthorized distribution.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}