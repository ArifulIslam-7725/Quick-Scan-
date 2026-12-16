import React, { useEffect, useState } from 'react';
import { CameraScanner } from './components/CameraScanner';
import { CropScreen } from './components/CropScreen';
import { EnhanceScreen } from './components/EnhanceScreen';
import { ExportModal } from './components/ExportModal';
import { HomeScreen } from './components/HomeScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PageManagerScreen } from './components/PageManagerScreen';
import { ResultsScreen } from './components/ResultsScreen';
import { importImagesAsPages, importPdfAsPages } from './services/importService';
import {
  createLargeBenchmarkDocument,
  createSampleDocument,
  deleteDocument,
  getAllDocuments,
  saveDocument,
} from './services/storage';
import { ExportResult, ScannedDocument, ScannedPage } from './types/scanner';

type Screen = 'home' | 'camera' | 'crop' | 'enhance' | 'manager' | 'results';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('home');
  const [documents, setDocuments] = useState<ScannedDocument[]>([]);
  const [currentDoc, setCurrentDoc] = useState<ScannedDocument | null>(null);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Load documents from IndexedDB on startup
  useEffect(() => {
    const loadDocs = async () => {
      try {
        setIsLoading(true);
        const docs = await getAllDocuments();
        if (docs.length === 0) {
          // Initialize with a high-fidelity 3-page sample contract
          const sample = await createSampleDocument(3, 'Executive Consulting Agreement');
          setDocuments([sample]);
        } else {
          setDocuments(docs);
        }
      } catch (err) {
        console.error('Failed to load initial documents:', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadDocs();
  }, []);

  // Save current document changes
  const handleUpdateCurrentDoc = async (updated: ScannedDocument) => {
    setCurrentDoc(updated);
    setDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    await saveDocument(updated);
  };

  // Open existing document in page manager
  const handleOpenDocument = (doc: ScannedDocument) => {
    setCurrentDoc(doc);
    setCurrentScreen('manager');
  };

  // Start new camera scan
  const handleStartScan = () => {
    setCurrentScreen('camera');
  };

  // Handle capture completed from CameraScanner
  const handleCaptureComplete = async (newPages: ScannedPage[]) => {
    if (newPages.length === 0) {
      setCurrentScreen('home');
      return;
    }

    if (currentDoc) {
      // Append pages to currently open document
      const updated: ScannedDocument = {
        ...currentDoc,
        pages: [...currentDoc.pages, ...newPages],
        updatedAt: Date.now(),
      };
      await handleUpdateCurrentDoc(updated);
      setActivePageIndex(currentDoc.pages.length);
      setCurrentScreen('crop');
    } else {
      // Create new document
      const newDoc: ScannedDocument = {
        id: 'doc_' + Date.now(),
        title: `Scan ${new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })}`,
        pages: newPages,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        compressionSettings: {
          mode: 'target',
          targetSizeKb: newPages.length >= 50 ? 3072 : 2048,
        },
      };

      await saveDocument(newDoc);
      setDocuments((prev) => [newDoc, ...prev]);
      setCurrentDoc(newDoc);
      setActivePageIndex(0);
      setCurrentScreen('crop');
    }
  };

  // Import images from gallery
  const handleImportImages = async (files: File[]) => {
    try {
      setIsLoading(true);
      const importedPages = await importImagesAsPages(files);
      if (importedPages.length === 0) return;

      if (currentDoc) {
        const updated: ScannedDocument = {
          ...currentDoc,
          pages: [...currentDoc.pages, ...importedPages],
          updatedAt: Date.now(),
        };
        await handleUpdateCurrentDoc(updated);
        setCurrentScreen('manager');
      } else {
        const newDoc: ScannedDocument = {
          id: 'doc_import_' + Date.now(),
          title: `Gallery Import (${importedPages.length} Pages)`,
          pages: importedPages,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          compressionSettings: {
            mode: 'target',
            targetSizeKb: 2048,
          },
        };
        await saveDocument(newDoc);
        setDocuments((prev) => [newDoc, ...prev]);
        setCurrentDoc(newDoc);
        setCurrentScreen('manager');
      }
    } catch (err) {
      alert('Error importing images: ' + (err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  // Import PDF file
  const handleImportPdf = async (file: File) => {
    try {
      setIsLoading(true);
      const importedPages = await importPdfAsPages(file);
      if (importedPages.length === 0) return;

      const newDoc: ScannedDocument = {
        id: 'doc_pdf_' + Date.now(),
        title: file.name.replace(/\.pdf$/i, ''),
        pages: importedPages,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        compressionSettings: {
          mode: 'target',
          targetSizeKb: 2048,
        },
      };

      await saveDocument(newDoc);
      setDocuments((prev) => [newDoc, ...prev]);
      setCurrentDoc(newDoc);
      setCurrentScreen('manager');
    } catch (err) {
      alert('Error importing PDF: ' + (err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  // Load synthetic sample or benchmark document (e.g. 50 or 100 pages)
  const handleLoadSample = async (pageCount: number) => {
    try {
      setIsLoading(true);
      const doc =
        pageCount <= 5
          ? await createSampleDocument(pageCount, 'Executive Consulting Agreement')
          : await createLargeBenchmarkDocument(pageCount);

      setDocuments((prev) => [doc, ...prev]);
      setCurrentDoc(doc);
      setCurrentScreen('manager');
    } catch (err) {
      console.error('Failed to load sample benchmark:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Delete document
  const handleDeleteDoc = async (id: string) => {
    await deleteDocument(id);
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    if (currentDoc?.id === id) {
      setCurrentDoc(null);
      setCurrentScreen('home');
    }
  };

  // Rename document
  const handleRenameDoc = async (id: string, newTitle: string) => {
    const docToUpdate = documents.find((d) => d.id === id);
    if (!docToUpdate) return;
    const updated: ScannedDocument = {
      ...docToUpdate,
      title: newTitle,
      updatedAt: Date.now(),
    };
    await saveDocument(updated);
    setDocuments((prev) => prev.map((d) => (d.id === id ? updated : d)));
    if (currentDoc?.id === id) {
      setCurrentDoc(updated);
    }
  };

  // Duplicate document
  const handleDuplicateDoc = async (doc: ScannedDocument) => {
    const dup: ScannedDocument = {
      ...doc,
      id: 'doc_copy_' + Date.now(),
      title: `${doc.title} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await saveDocument(dup);
    setDocuments((prev) => [dup, ...prev]);
  };

  // Crop screen actions
  const handleSaveCrop = async (updatedPages: ScannedPage[]) => {
    if (!currentDoc) return;
    const updated: ScannedDocument = {
      ...currentDoc,
      pages: updatedPages,
      updatedAt: Date.now(),
    };
    await handleUpdateCurrentDoc(updated);
    // Proceed to Enhance screen
    setCurrentScreen('enhance');
  };

  // Enhance screen actions
  const handleSaveEnhance = async (updatedPages: ScannedPage[]) => {
    if (!currentDoc) return;
    const updated: ScannedDocument = {
      ...currentDoc,
      pages: updatedPages,
      updatedAt: Date.now(),
    };
    await handleUpdateCurrentDoc(updated);
    setCurrentScreen('manager');
  };

  // Export success
  const handleExportSuccess = (result: ExportResult) => {
    setExportResult(result);
    setIsExportModalOpen(false);
    setCurrentScreen('results');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-emerald-500 selection:text-white">
      {/* Screen 1: Home Screen */}
      {currentScreen === 'home' && (
        <HomeScreen
          documents={documents}
          onOpenDocument={handleOpenDocument}
          onNewScan={() => {
            setCurrentDoc(null);
            handleStartScan();
          }}
          onImportImages={handleImportImages}
          onImportPdf={handleImportPdf}
          onLoadSample={handleLoadSample}
          onDeleteDocument={handleDeleteDoc}
          onDuplicateDocument={handleDuplicateDoc}
          onRenameDocument={handleRenameDoc}
          isLoading={isLoading}
        />
      )}

      {/* Screen 2: Camera Scanner */}
      {currentScreen === 'camera' && (
        <CameraScanner
          onCaptureComplete={handleCaptureComplete}
          onCancel={() => {
            if (currentDoc) {
              setCurrentScreen('manager');
            } else {
              setCurrentScreen('home');
            }
          }}
          initialBatchMode={false}
        />
      )}

      {/* Screen 3: Interactive Crop Screen */}
      {currentScreen === 'crop' && currentDoc && (
        <CropScreen
          pages={currentDoc.pages}
          initialPageIndex={activePageIndex}
          onSaveCrop={handleSaveCrop}
          onCancel={() => setCurrentScreen('manager')}
        />
      )}

      {/* Screen 4: CamScanner Enhancement Filters Screen */}
      {currentScreen === 'enhance' && currentDoc && (
        <EnhanceScreen
          pages={currentDoc.pages}
          initialPageIndex={activePageIndex}
          onSave={handleSaveEnhance}
          onCancel={() => setCurrentScreen('manager')}
        />
      )}

      {/* Screen 5: Page Manager Screen */}
      {currentScreen === 'manager' && currentDoc && (
        <PageManagerScreen
          document={currentDoc}
          onUpdateDocument={handleUpdateCurrentDoc}
          onOpenCrop={(idx) => {
            setActivePageIndex(idx);
            setCurrentScreen('crop');
          }}
          onOpenEnhance={(idx) => {
            setActivePageIndex(idx);
            setCurrentScreen('enhance');
          }}
          onAddFromCamera={() => setCurrentScreen('camera')}
          onAddFromGallery={handleImportImages}
          onStartExport={() => setIsExportModalOpen(true)}
          onDeleteDocument={handleDeleteDoc}
          onBack={() => {
            setCurrentDoc(null);
            setCurrentScreen('home');
          }}
        />
      )}

      {/* Screen 6: Export Results Screen */}
      {currentScreen === 'results' && exportResult && (
        <ResultsScreen
          result={exportResult}
          onBackToEdit={() => setCurrentScreen('manager')}
          onDoneHome={() => {
            setCurrentDoc(null);
            setCurrentScreen('home');
          }}
        />
      )}

      {/* Export & Size Control Modal */}
      {currentDoc && (
        <ExportModal
          document={currentDoc}
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          onExportSuccess={handleExportSuccess}
        />
      )}

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
  );
}
