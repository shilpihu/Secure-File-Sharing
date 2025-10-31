import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Unlock, Upload, Download, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { importKey, decryptFile, downloadFile, formatFileSize } from '@/utils/crypto';

export default function DecryptPage() {
  const navigate = useNavigate();
  const [encryptedFile, setEncryptedFile] = useState(null);
  const [encryptionKey, setEncryptionKey] = useState('');
  const [decrypting, setDecrypting] = useState(false);
  const [decryptedFilename, setDecryptedFilename] = useState('');

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setEncryptedFile(file);
      // Remove .enc extension if present
      const originalName = file.name.replace(/\.enc$/i, '');
      setDecryptedFilename(originalName);
    }
  };

  const handleDecrypt = async () => {
    if (!encryptedFile) {
      toast.error('Please select an encrypted file');
      return;
    }

    if (!encryptionKey.trim()) {
      toast.error('Please enter the encryption key');
      return;
    }

    try {
      setDecrypting(true);

      // Import the encryption key
      const key = await importKey(encryptionKey.trim());

      // Decrypt the file
      const decryptedBlob = await decryptFile(encryptedFile, key);

      // Download the decrypted file
      downloadFile(decryptedBlob, decryptedFilename);

      toast.success('File decrypted and downloaded successfully!');
      
      // Reset form
      setEncryptedFile(null);
      setEncryptionKey('');
      setDecryptedFilename('');
    } catch (error) {
      console.error('Decryption error:', error);
      toast.error('Decryption failed. Please check your encryption key and try again.');
    } finally {
      setDecrypting(false);
    }
  };

  return (
    <div className="page-container">
      <div className="max-w-3xl w-full space-y-8 fade-in">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="p-4 bg-gradient-to-br from-sky-100 to-cyan-100 rounded-2xl">
              <Unlock className="w-12 h-12 text-sky-600" />
            </div>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900">
            Decrypt File
          </h1>
          <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto">
            Decrypt your downloaded file using the encryption key provided by the sender.
          </p>
        </div>

        {/* Decrypt Card */}
        <Card className="card" data-testid="decrypt-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-sky-600" />
              Decrypt File
            </CardTitle>
            <CardDescription>
              Select the encrypted file and enter your decryption key
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Instructions */}
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Make sure you have both the encrypted file downloaded and the encryption key from
                the sender.
              </AlertDescription>
            </Alert>

            {/* File Selection */}
            <div className="space-y-2">
              <Label htmlFor="encrypted-file">Encrypted File</Label>
              <div
                className="upload-zone rounded-xl p-8 text-center cursor-pointer"
                onClick={() => document.getElementById('encrypted-file').click()}
                data-testid="encrypted-file-zone"
              >
                <Upload className="w-12 h-12 mx-auto mb-3 text-sky-600" />
                <p className="text-base font-medium text-gray-900 mb-1">
                  {encryptedFile ? encryptedFile.name : 'Select encrypted file'}
                </p>
                {encryptedFile && (
                  <p className="text-sm text-gray-500">{formatFileSize(encryptedFile.size)}</p>
                )}
                <input
                  id="encrypted-file"
                  type="file"
                  className="hidden"
                  onChange={handleFileSelect}
                  data-testid="encrypted-file-input"
                />
              </div>
            </div>

            {/* Encryption Key Input */}
            <div className="space-y-2">
              <Label htmlFor="key" className="flex items-center gap-2">
                <Lock className="w-4 h-4" />
                Encryption Key
              </Label>
              <Input
                id="key"
                type="text"
                placeholder="Paste your encryption key here"
                value={encryptionKey}
                onChange={(e) => setEncryptionKey(e.target.value)}
                className="font-mono"
                data-testid="decryption-key-input"
              />
              <p className="text-sm text-gray-500">
                This is the key provided by the file sender
              </p>
            </div>

            {/* Output Filename */}
            <div className="space-y-2">
              <Label htmlFor="filename">Decrypted Filename</Label>
              <Input
                id="filename"
                type="text"
                placeholder="filename.ext"
                value={decryptedFilename}
                onChange={(e) => setDecryptedFilename(e.target.value)}
                data-testid="filename-input"
              />
              <p className="text-sm text-gray-500">Name for the decrypted file</p>
            </div>

            {/* Decrypt Button */}
            <Button
              className="w-full btn-primary"
              size="lg"
              onClick={handleDecrypt}
              disabled={!encryptedFile || !encryptionKey || decrypting}
              data-testid="decrypt-button"
            >
              <Unlock className="w-4 h-4 mr-2" />
              {decrypting ? 'Decrypting...' : 'Decrypt & Download'}
            </Button>

            {/* Navigation */}
            <div className="flex gap-3">
              <Button
                className="flex-1 btn-secondary"
                onClick={() => navigate('/')}
                data-testid="upload-new-button"
              >
                Upload New File
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* How it Works */}
        <Card className="card">
          <CardHeader>
            <CardTitle>How Decryption Works</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3 text-gray-600">
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center text-sm font-semibold">
                  1
                </span>
                <span>Download the encrypted file using the share link</span>
              </li>
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center text-sm font-semibold">
                  2
                </span>
                <span>Get the encryption key from the person who shared the file</span>
              </li>
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center text-sm font-semibold">
                  3
                </span>
                <span>Upload the encrypted file and paste the key on this page</span>
              </li>
              <li className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center text-sm font-semibold">
                  4
                </span>
                <span>Click decrypt to get your original file back</span>
              </li>
            </ol>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}