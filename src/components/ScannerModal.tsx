"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { BookCover } from "@/components/BookCover";
import { TicoMascot } from "@/components/TicoMascot";
import { getAuthIdToken } from "@/lib/firebase/auth-client";
import {
  analyzeBookImageClient,
  fileToDataUrl,
  renderSampleBookCoverDataUrl,
  renderSampleOpenPageDataUrl,
  SAMPLE_COVER_PRESETS,
  type SampleBookPreset,
} from "@/lib/vision-client";
import type { Book, BookCategory, BookStatus, IdentifiedBookCandidate } from "@/types/book";

const CATEGORIES: BookCategory[] = [
  "Ficção",
  "Produtividade",
  "Tecnologia",
  "Psicologia",
  "Biografia",
  "Fantasia",
  "Negócios",
  "Ciências",
  "Filosofia",
  "Outro",
];

interface ScannerModalProps {
  open: boolean;
  mode: "cover" | "page";
  targetBook?: Book | null;
  existingBooks: Book[];
  aiProvider: "auto" | "gemini" | "local";
  aiConsent: boolean;
  geminiConfigured: boolean;
  onGrantAiConsent: () => void;
  onClose: () => void;
  onSaveBook: (payload: {
    title: string;
    subtitle?: string;
    author: string;
    isbn?: string;
    publisher?: string;
    totalPages: number;
    currentPage: number;
    status: BookStatus;
    category: BookCategory;
    coverUrl?: string;
    capturedPhotoUrl?: string;
    synopsis?: string;
    aiTip?: string;
    aiEngine: "gemini" | "openai" | "ocr-local" | "manual" | "catalog";
    aiConfidence: number;
  }) => void;
  onUpdatePageFromScan: (bookId: string, newPage: number) => void;
  onOpenBook?: (book: Book) => void;
}

export function ScannerModal({
  open,
  mode,
  targetBook,
  existingBooks,
  aiProvider,
  aiConsent,
  geminiConfigured,
  onGrantAiConsent,
  onClose,
  onSaveBook,
  onUpdatePageFromScan,
  onOpenBook,
}: ScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<"capture" | "analyzing" | "review">("capture");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [analyzeStatus, setAnalyzeStatus] = useState("Iniciando leitura com IA...");
  const [capturedFull, setCapturedFull] = useState<string | null>(null);
  const [capturedThumb, setCapturedThumb] = useState<string | null>(null);
  const [candidate, setCandidate] = useState<IdentifiedBookCandidate | null>(null);
  const [usedCloudAi, setUsedCloudAi] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable form state
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [totalPages, setTotalPages] = useState(256);
  const [currentPage, setCurrentPage] = useState(0);
  const [category, setCategory] = useState<BookCategory>("Outro");
  const [status, setStatus] = useState<BookStatus>("reading");
  const [isbn, setIsbn] = useState("");
  const [synopsis, setSynopsis] = useState("");
  const [aiTip, setAiTip] = useState("");
  const [preferSnappedCover, setPreferSnappedCover] = useState(true);
  const [detectedPage, setDetectedPage] = useState<number>(targetBook?.currentPage ?? 1);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Câmera ao vivo indisponível neste navegador. Envie uma foto ou teste com capa de exemplo.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError("Sem permissão de câmera ou nenhuma webcam conectada. Use o envio de foto ou os exemplos abaixo!");
      setCameraActive(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      startCamera();
    }, 0);
    return () => {
      clearTimeout(timer);
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
    };
  }, [open, startCamera]);

  const applyCandidateToForm = (c: IdentifiedBookCandidate) => {
    setTitle(c.title);
    setAuthor(c.author);
    setTotalPages(c.totalPages || 256);
    setCategory(c.category || "Outro");
    setIsbn(c.isbn || "");
    setSynopsis(c.synopsis || "");
    setAiTip(c.aiTip || "");
    setCurrentPage(0);
    setStatus("reading");
    setPreferSnappedCover(!c.coverUrl);
    if (c.detectedPageNumber) {
      setDetectedPage(c.detectedPageNumber);
    }
  };

  const processCapturedImage = async (rawDataUrl: string) => {
    stopCamera();
    setStep("analyzing");
    setErrorMsg(null);
    setCapturedFull(rawDataUrl);

    try {
      const useGemini = aiProvider !== "local" && geminiConfigured && aiConsent;
      const signals = await analyzeBookImageClient(rawDataUrl, {
        skipOcr: useGemini,
        onProgress: (msg) => setAnalyzeStatus(msg),
      });
      setCapturedThumb(signals.thumbnailDataUrl);

      setAnalyzeStatus(
        mode === "page"
          ? "IA detectando o número da página..."
          : "IA identificando livro e consultando catálogo..."
      );

      const idToken = await getAuthIdToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (idToken) headers.Authorization = `Bearer ${idToken}`;

      const response = await fetch("/api/ai/identify-book", {
        method: "POST",
        headers,
        body: JSON.stringify({
          imageBase64: signals.compressedAiImage,
          mimeType: "image/jpeg",
          ocrText: signals.ocrText,
          ocrLines: signals.ocrLines,
          isbn: signals.isbn,
          provider: aiProvider,
          aiConsent,
          mode,
        }),
      });

      if (!response.ok) {
        const errBody = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errBody?.error || "Erro ao consultar a IA.");
      }

      const data = (await response.json()) as {
        candidate: IdentifiedBookCandidate;
        usedCloudAi: boolean;
      };

      setCandidate(data.candidate);
      setUsedCloudAi(data.usedCloudAi);
      applyCandidateToForm(data.candidate);
      setStep("review");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao processar a foto.");
      setStep("capture");
    }
  };

  const handleCaptureFromVideo = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    processCapturedImage(dataUrl);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    await processCapturedImage(dataUrl);
    e.target.value = "";
  };

  const handleSamplePreset = async (preset: SampleBookPreset) => {
    const dataUrl = renderSampleBookCoverDataUrl(preset);
    if (dataUrl) await processCapturedImage(dataUrl);
  };

  const handleSamplePage = async () => {
    const nextPg = Math.min(targetBook?.totalPages ?? 320, (targetBook?.currentPage ?? 84) + 12);
    const dataUrl = renderSampleOpenPageDataUrl(nextPg);
    if (dataUrl) await processCapturedImage(dataUrl);
  };

  const duplicateBook =
    mode === "cover"
      ? existingBooks.find(
          (b) =>
            (isbn && b.isbn && b.isbn === isbn) ||
            (title.trim().length > 2 &&
              b.title.toLowerCase().trim() === title.toLowerCase().trim())
        )
      : undefined;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Scanner de livro com IA"
    >
      <div className="relative w-full max-w-lg max-h-[94vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#12131d] border border-white/10 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#12131d]/95 backdrop-blur border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7c6bff]/20 border border-[#7c6bff]/40 text-[#a598ff]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-white">
                {mode === "page" ? "Fotografar Página Atual" : "Escanear Livro com IA"}
              </h2>
              <p className="text-xs text-slate-400">
                {mode === "page"
                  ? `A IA lê a página para atualizar "${targetBook?.title ?? "seu livro"}"`
                  : "Tire foto da capa ou código de barras para salvar"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-white/5 hover:text-white transition"
            aria-label="Fechar scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {errorMsg && (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-200">
              {errorMsg}
            </div>
          )}

          {step === "capture" && geminiConfigured && !aiConsent && aiProvider !== "local" && (
            <div className="rounded-2xl bg-[#191b2c] border border-[#7c6bff]/35 px-4 py-3 flex items-center justify-between gap-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong>Gemini Vision disponível:</strong> autorize o envio desta foto para
                reconhecimento mais preciso (ou continue com OCR local gratuito).
              </p>
              <button
                type="button"
                onClick={onGrantAiConsent}
                className="shrink-0 rounded-xl bg-[#7c6bff] px-3 py-1.5 text-xs font-extrabold text-white"
              >
                Autorizar
              </button>
            </div>
          )}

          {/* STEP 1: CAPTURE */}
          {step === "capture" && (
            <div className="space-y-4">
              {/* Viewfinder */}
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#090a10] border border-white/10 flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${cameraActive ? "block" : "hidden"}`}
                />

                {cameraActive ? (
                  <>
                    {/* Corner brackets & scan beam */}
                    <div className="pointer-events-none absolute inset-6 border border-white/15 rounded-2xl">
                      <span className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-4 border-l-4 border-[#7c6bff] rounded-tl-xl" />
                      <span className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-4 border-r-4 border-[#7c6bff] rounded-tr-xl" />
                      <span className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-4 border-l-4 border-[#7c6bff] rounded-bl-xl" />
                      <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-4 border-r-4 border-[#7c6bff] rounded-br-xl" />
                      <div className="animate-scan-beam absolute inset-x-2 h-0.5 bg-gradient-to-r from-transparent via-[#38bdf8] to-transparent shadow-[0_0_12px_#38bdf8]" />
                    </div>
                    <span className="absolute bottom-3 rounded-full bg-black/65 px-3 py-1 text-[11px] font-medium text-slate-200 backdrop-blur">
                      {mode === "page"
                        ? "Enquadre o número da página"
                        : "Enquadre a capa ou código ISBN"}
                    </span>
                  </>
                ) : (
                  <div className="p-6 text-center space-y-3 max-w-xs">
                    <TicoMascot mood="scanning" size={68} className="mx-auto" />
                    <p className="text-sm font-semibold text-white">
                      {cameraError ? "Câmera indisponível no momento" : "Pronto para escanear!"}
                    </p>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {cameraError ??
                        "Envie uma foto do seu livro da galeria ou tire foto pelo celular."}
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="duo-btn-purple inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold text-white"
                    >
                      <Upload className="w-4 h-4" />
                      Enviar / Tirar Foto
                    </button>
                  </div>
                )}
              </div>

              {/* Hidden native camera/file picker */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />

              {/* Action buttons */}
              <div className="grid grid-cols-2 gap-3">
                {cameraActive ? (
                  <button
                    type="button"
                    onClick={handleCaptureFromVideo}
                    className="duo-btn-purple col-span-2 sm:col-span-1 flex items-center justify-center gap-2 rounded-2xl py-3.5 px-4 text-sm font-extrabold text-white"
                  >
                    <Camera className="w-5 h-5" />
                    Tirar Foto Agora
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="duo-btn-indigo flex items-center justify-center gap-2 rounded-2xl py-3 px-4 text-sm font-bold text-slate-200"
                  >
                    <Camera className="w-4 h-4" />
                    Tentar Câmera
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="duo-btn-indigo flex items-center justify-center gap-2 rounded-2xl py-3 px-4 text-sm font-bold text-slate-200"
                >
                  <ImagePlus className="w-4 h-4" />
                  Galeria / Arquivo
                </button>
              </div>

              {/* Quick Demo / Test Book Covers */}
              <div className="rounded-2xl bg-[#181a28] border border-white/8 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Wand2 className="w-3.5 h-3.5 text-[#7c6bff]" />
                    Testar I.A. agora com foto de exemplo
                  </span>
                </div>
                {mode === "page" ? (
                  <button
                    type="button"
                    onClick={handleSamplePage}
                    className="w-full rounded-xl bg-[#24263b] hover:bg-[#2d304b] border border-white/10 px-3 py-2.5 text-left text-xs font-semibold text-slate-200 transition"
                  >
                    📄 Testar foto de página aberta (pág.{" "}
                    {Math.min(targetBook?.totalPages ?? 320, (targetBook?.currentPage ?? 84) + 12)})
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {SAMPLE_COVER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSamplePreset(preset)}
                        className="rounded-xl bg-[#222438] hover:bg-[#2c2f4a] border border-white/10 px-3 py-2 text-left transition"
                      >
                        <p className="text-xs font-bold text-white truncate">{preset.label}</p>
                        <p className="text-[10px] text-slate-400 truncate">{preset.author}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: ANALYZING */}
          {step === "analyzing" && (
            <div className="py-6 flex flex-col items-center text-center space-y-5">
              <div className="relative w-40 h-52 rounded-2xl overflow-hidden border-2 border-[#7c6bff]/60 shadow-[0_0_30px_rgba(124,107,255,0.25)]">
                {capturedFull && (
                  <Image
                    src={capturedFull}
                    alt="Foto capturada"
                    fill
                    unoptimized
                    className="object-cover opacity-80"
                  />
                )}
                <div className="animate-scan-beam absolute inset-x-0 h-1 bg-[#38bdf8] shadow-[0_0_16px_#38bdf8]" />
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#7c6bff]/15 border border-[#7c6bff]/30 px-4 py-1.5 text-xs font-bold text-[#b8aeff]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {analyzeStatus}
                </div>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  Extraindo capa, título, ISBN e calculando trilha de leitura...
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: REVIEW & SAVE */}
          {step === "review" && candidate && mode === "page" && targetBook && (
            <div className="space-y-4">
              <div className="foco-hero-card rounded-2xl p-4 flex items-center gap-4">
                <TicoMascot mood="happy" size={56} />
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                    <Sparkles className="w-3 h-3" />
                    {usedCloudAi ? "IA Vision" : "OCR Local"} ·{" "}
                    {Math.round(candidate.confidence * 100)}% confiança
                  </span>
                  <p className="text-sm font-semibold text-white">{candidate.aiTip}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#181a28] border border-white/10 p-4 space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Página identificada para &ldquo;{targetBook.title}&rdquo;
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={1}
                    max={targetBook.totalPages}
                    value={detectedPage}
                    onChange={(e) => setDetectedPage(Math.max(1, Number(e.target.value) || 1))}
                    className="w-28 rounded-xl bg-[#0e0f17] border border-white/15 px-3 py-2.5 text-lg font-mono font-bold text-white focus:border-[#7c6bff] focus:outline-none"
                  />
                  <span className="text-sm text-slate-400">de {targetBook.totalPages} páginas</span>
                </div>
                <p className="text-xs text-emerald-400">
                  +{Math.max(5, Math.max(0, detectedPage - targetBook.currentPage) * 2)} XP ao atualizar!
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setStep("capture");
                    startCamera();
                  }}
                  className="duo-btn-indigo flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3 text-sm font-bold text-slate-200"
                >
                  <RotateCcw className="w-4 h-4" />
                  Refazer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdatePageFromScan(targetBook.id, Math.min(targetBook.totalPages, detectedPage));
                    onClose();
                  }}
                  className="duo-btn-emerald flex-1 flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold text-white"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Salvar Página {detectedPage}
                </button>
              </div>
            </div>
          )}

          {step === "review" && candidate && mode === "cover" && (
            <div className="space-y-4">
              {/* AI Confidence Banner */}
              <div className="foco-hero-card rounded-2xl p-4 flex items-start gap-3.5">
                <BookCover
                  title={title || "Livro"}
                  author={author}
                  category={category}
                  coverUrl={preferSnappedCover ? undefined : candidate.coverUrl}
                  capturedPhotoUrl={preferSnappedCover ? capturedThumb ?? undefined : undefined}
                  size="md"
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                      <Sparkles className="w-3 h-3" />
                      {usedCloudAi
                        ? "Identificado por IA Vision"
                        : candidate.engine === "catalog"
                        ? "ISBN + Catálogo"
                        : "OCR Local + Catálogo"}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {Math.round(candidate.confidence * 100)}% precisão
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {aiTip || "Pronto para entrar na sua estante gamificada!"}
                  </p>
                  {candidate.coverUrl && capturedThumb && (
                    <button
                      type="button"
                      onClick={() => setPreferSnappedCover((p) => !p)}
                      className="text-[11px] font-bold text-[#a598ff] hover:underline"
                    >
                      {preferSnappedCover
                        ? "Usar capa oficial do catálogo →"
                        : "Usar minha foto da capa →"}
                    </button>
                  )}
                </div>
              </div>

              {/* Alternative matches from catalog */}
              {candidate.alternatives && candidate.alternatives.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Outras edições parecidas
                  </p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {candidate.alternatives.map((alt, i) => (
                      <button
                        key={`${alt.title}-${i}`}
                        type="button"
                        onClick={() =>
                          applyCandidateToForm({
                            ...alt,
                            confidence: 0.9,
                            engine: candidate.engine,
                          })
                        }
                        className="shrink-0 rounded-xl bg-[#1a1c2b] hover:bg-[#23263a] border border-white/10 px-3 py-1.5 text-left transition max-w-[180px]"
                      >
                        <p className="text-xs font-bold text-white truncate">{alt.title}</p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {alt.author} · {alt.totalPages}p
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Duplicate check */}
              {duplicateBook && (
                <div className="rounded-2xl bg-amber-500/12 border border-amber-400/35 px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-amber-200">
                      &ldquo;{duplicateBook.title}&rdquo; já está na sua estante!
                    </p>
                    <p className="text-[11px] text-amber-300/80">
                      Você está na página {duplicateBook.currentPage} de {duplicateBook.totalPages}.
                    </p>
                  </div>
                  {onOpenBook && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenBook(duplicateBook);
                      }}
                      className="shrink-0 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-black"
                    >
                      Abrir livro
                    </button>
                  )}
                </div>
              )}

              {/* Editable Form */}
              <div className="grid grid-cols-1 gap-3 rounded-2xl bg-[#181a28] border border-white/8 p-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    Título do livro
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-xl bg-[#0e0f17] border border-white/12 px-3 py-2 text-sm font-semibold text-white focus:border-[#7c6bff] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Autor</label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="w-full rounded-xl bg-[#0e0f17] border border-white/12 px-3 py-2 text-sm text-white focus:border-[#7c6bff] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">
                      Páginas
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={totalPages}
                      onChange={(e) => setTotalPages(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full rounded-xl bg-[#0e0f17] border border-white/12 px-3 py-2 text-sm font-mono text-white focus:border-[#7c6bff] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">
                      Pág. atual
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={totalPages}
                      value={currentPage}
                      onChange={(e) =>
                        setCurrentPage(Math.min(totalPages, Math.max(0, Number(e.target.value) || 0)))
                      }
                      className="w-full rounded-xl bg-[#0e0f17] border border-white/12 px-3 py-2 text-sm font-mono text-white focus:border-[#7c6bff] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">
                      Categoria
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as BookCategory)}
                      className="w-full rounded-xl bg-[#0e0f17] border border-white/12 px-2 py-2 text-xs font-semibold text-white focus:border-[#7c6bff] focus:outline-none"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  {(
                    [
                      { id: "reading", label: "Lendo agora" },
                      { id: "want_to_read", label: "Quero ler" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStatus(opt.id)}
                      className={`flex-1 rounded-xl py-2 text-xs font-bold border transition ${
                        status === opt.id
                          ? "bg-[#7c6bff]/20 border-[#7c6bff] text-white"
                          : "bg-[#0e0f17] border-white/10 text-slate-400"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep("capture");
                    startCamera();
                  }}
                  className="duo-btn-indigo flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3.5 text-sm font-bold text-slate-200"
                >
                  <RotateCcw className="w-4 h-4" />
                  Nova foto
                </button>
                <button
                  type="button"
                  disabled={!title.trim()}
                  onClick={() => {
                    onSaveBook({
                      title: title.trim(),
                      subtitle: candidate.subtitle,
                      author: author.trim() || "Autor desconhecido",
                      isbn: isbn.trim() || undefined,
                      publisher: candidate.publisher,
                      totalPages,
                      currentPage,
                      status: currentPage >= totalPages ? "completed" : status,
                      category,
                      coverUrl: candidate.coverUrl,
                      capturedPhotoUrl: preferSnappedCover ? capturedThumb ?? undefined : undefined,
                      synopsis: synopsis || undefined,
                      aiTip: aiTip || undefined,
                      aiEngine: candidate.engine,
                      aiConfidence: candidate.confidence,
                    });
                    onClose();
                  }}
                  className="duo-btn-emerald flex-1 flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-extrabold text-white disabled:opacity-50"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Salvar na Estante (+50 XP)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
