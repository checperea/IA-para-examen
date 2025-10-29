import React, { useState, useCallback, ChangeEvent, useEffect } from 'react';
import { solveWithGemini } from './services/geminiService';

// --- Custom Hook for Online Status ---
const useOnlineStatus = () => {
    const [isOnline, setIsOnline] = useState(navigator.onLine);

    useEffect(() => {
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    return isOnline;
};


// --- Constants ---
const ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'application/pdf',
    'application/msword', // .doc
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document' // .docx
];
const ALLOWED_FILE_EXTENSIONS = '.jpeg,.jpg,.png,.gif,.pdf,.doc,.docx';


// --- Helper Functions ---
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // remove "data:*/*;base64," prefix
      resolve(result.split(',')[1]);
    };
    reader.onerror = (error) => reject(error);
  });
};


// --- SVG Icon Components ---
const SparklesIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M12 2L14.39 8.36L21 10.07L16.31 15.14L18.18 22L12 18.27L5.82 22L7.69 15.14L3 10.07L9.61 8.36L12 2z"/></svg>
);


// --- UI Components ---
const Header: React.FC = () => (
    <header className="text-center p-4">
        <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-teal-400">
            Tutor IA para Exámenes
        </h1>
        <p className="mt-2 text-lg text-slate-600 dark:text-slate-400">
           Carga un documento y haz preguntas para obtener respuestas al instante.
        </p>
    </header>
);

interface FilePreviewProps {
    file: File;
    onRemove: () => void;
}

const FilePreview: React.FC<FilePreviewProps> = ({ file, onRemove }) => (
    <div className="mt-4 relative group w-full max-w-sm mx-auto p-4 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg flex flex-col items-center justify-center text-center bg-slate-100 dark:bg-slate-700/50">
        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-slate-500 dark:text-slate-400 mb-2"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" /></svg>
        <p className="font-semibold text-slate-800 dark:text-slate-200 break-all">{file.name}</p>
        <p className="text-sm text-slate-600 dark:text-slate-400">{Math.round(file.size / 1024)} KB</p>
        <button onClick={onRemove} className="absolute -top-2 -right-2 bg-red-500 hover:bg-red-600 text-white rounded-full p-1.5 shadow-lg transition-transform transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
    </div>
);


interface AnswerDisplayProps {
    answer: string | null;
    isLoading: boolean;
}

const AnswerDisplay: React.FC<AnswerDisplayProps> = ({ answer, isLoading }) => {
    if (isLoading) {
        return (
            <div className="text-center p-8">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500 mx-auto"></div>
                <p className="mt-4 text-slate-600 dark:text-slate-400">La IA está pensando...</p>
            </div>
        );
    }

    if (!answer) {
        return (
            <div className="text-center p-8 text-slate-500 dark:text-slate-400 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg">
                <SparklesIcon className="w-12 h-12 mx-auto text-slate-400 dark:text-slate-500" />
                <p className="mt-2 font-medium">Aún no hay respuesta.</p>
                <p className="text-sm">¡Haz una pregunta para comenzar!</p>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-6 bg-white dark:bg-slate-800 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold text-indigo-600 dark:text-indigo-400 mb-4">Respuesta de la IA:</h3>
            <div className="prose prose-slate dark:prose-invert max-w-none whitespace-pre-wrap">
                {answer}
            </div>
        </div>
    );
};

const OfflineBanner: React.FC = () => (
    <div className="fixed bottom-0 left-0 right-0 bg-yellow-500 text-yellow-900 text-center p-2 text-sm font-semibold z-50">
        Estás desconectado. Se requiere conexión a internet para usar esta aplicación.
    </div>
);


// --- Main App Component ---
export default function App() {
    const isOnline = useOnlineStatus();
    const [question, setQuestion] = useState('');
    const [contextFile, setContextFile] = useState<File | null>(null);
    const [answer, setAnswer] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
             if (!ALLOWED_MIME_TYPES.includes(file.type)) {
                setError(`Tipo de archivo no válido. Sube archivos JPG, PNG, GIF, PDF o Word.`);
                removeFile();
                e.target.value = '';
                return;
            }
            setError(null);
            setContextFile(file);
        }
    };

    const removeFile = () => {
        setContextFile(null);
        setError(null);
    };

    const handleSubmit = useCallback(async () => {
        if (!question.trim()) {
            setError('Por favor, escribe una pregunta para continuar.');
            return;
        }
        if (!isOnline) {
            setError('No hay conexión a internet. Conéctate para obtener una respuesta.');
            return;
        }

        setIsLoading(true);
        setError(null);
        setAnswer(null);

        try {
            let filePayload: { mimeType: string; data: string } | null = null;
            if (contextFile) {
                const base64Data = await fileToBase64(contextFile);
                filePayload = { mimeType: contextFile.type, data: base64Data };
            }

            const result = await solveWithGemini(question, filePayload);
            setAnswer(result);
        } catch (err: any) {
            setError(err.message || 'Ocurrió un error inesperado.');
        } finally {
            setIsLoading(false);
        }
    }, [question, contextFile, isOnline]);

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col items-center p-4">
            <main className="w-full max-w-2xl mx-auto space-y-6">
                <Header />

                <div className="bg-white dark:bg-slate-800/50 p-6 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700">
                    
                    <div className="space-y-4">
                         <div className="text-center">
                            <label htmlFor="file-upload" className={`cursor-pointer inline-block font-semibold py-3 px-6 rounded-lg transition-colors border border-slate-300 dark:border-slate-600 ${!isOnline ? 'bg-slate-200 dark:bg-slate-700 text-slate-500 cursor-not-allowed' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300'}`}>
                                {contextFile ? "Cambiar Documento" : "Subir Documento de Contexto (Opcional)"}
                            </label>
                            <input id="file-upload" type="file" className="hidden" accept={ALLOWED_FILE_EXTENSIONS} onChange={handleFileChange} disabled={!isOnline} />
                            {contextFile && <FilePreview file={contextFile} onRemove={removeFile} />}
                        </div>

                        <textarea
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            placeholder={contextFile ? "Haz una pregunta sobre el documento..." : "Escribe tu pregunta aquí..."}
                            className="w-full p-3 border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-50 dark:bg-slate-700 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition resize-none"
                            rows={4}
                            disabled={!isOnline}
                        />
                    </div>

                    <div className="mt-6">
                        <button
                            onClick={handleSubmit}
                            disabled={isLoading || !isOnline}
                            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 ease-in-out disabled:bg-indigo-400 disabled:cursor-not-allowed transform hover:scale-105 active:scale-100"
                        >
                            {isLoading ? (
                                <>
                                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                                    Resolviendo...
                                </>
                            ) : (
                                <>
                                    <SparklesIcon className="w-5 h-5" />
                                    Obtener Respuesta
                                </>
                            )}
                        </button>
                    </div>

                    {error && <p className="mt-4 text-center text-red-500 bg-red-100 dark:bg-red-900/50 p-3 rounded-lg">{error}</p>}
                </div>

                <div className="w-full">
                    <AnswerDisplay answer={answer} isLoading={isLoading} />
                </div>
            </main>
             <footer className="text-center py-4 mt-auto">
                <p className="text-sm text-slate-500 dark:text-slate-400">Powered by Google Gemini</p>
            </footer>
            {!isOnline && <OfflineBanner />}
        </div>
    );
}
