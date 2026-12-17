import { useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  generateQuestionSchema,
  type GenerateQuestionRequest,
  type QuestionItem,
} from "@shared/schema";
import { type YoutubeVideo } from "@shared/routes";
import { useGenerateQuestions } from "@/hooks/use-questions";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  GraduationCap,
  Sparkles,
  Calculator,
  FlaskConical,
  Dna,
  Atom,
  Loader2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Trophy,
  XCircle,
  CheckCircle2,
  FileText,
  PenLine,
  PlayCircle,
  Search,
  ExternalLink,
  Youtube,
  AlertCircle,
} from "lucide-react";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CardCustom } from "@/components/ui/card-custom";
import { Progress } from "@/components/ui/progress";

type ActiveTab = "soru" | "konu";

type KonuMode = "video" | "not" | null;

export default function Home() {
  const { toast } = useToast();
  const generateMutation = useGenerateQuestions();
  const [activeTab, setActiveTab] = useState<ActiveTab>("soru");

  // Konu Anlatımı state
  const [konuGrade, setKonuGrade] = useState("9");
  const [konuSubject, setKonuSubject] = useState("Matematik");
  const [konuTopic, setKonuTopic] = useState("");
  const [konuMode, setKonuMode] = useState<KonuMode>(null);
  const [youtubeVideos, setYoutubeVideos] = useState<YoutubeVideo[]>([]);
  const [lessonNotes, setLessonNotes] = useState<string>("");

  // Soru Üretimi state
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [showResult, setShowResult] = useState(false);
  const [isQuizFinished, setIsQuizFinished] = useState(false);

  const [moreSearchDone, setMoreSearchDone] = useState(false);

  const youtubeMutation = useMutation({
    mutationFn: async (data: { grade: string; subject: string; topic: string; searchType?: string }) => {
      const res = await apiRequest("POST", "/api/topic/youtube", data);
      return res.json() as Promise<{ videos: YoutubeVideo[] }>;
    },
    onSuccess: (data) => {
      setYoutubeVideos(data.videos);
      setMoreSearchDone(false);
    },
    onError: () => {
      toast({
        title: "Hata",
        description: "YouTube videoları yüklenemedi. Lütfen tekrar deneyin.",
        variant: "destructive",
      });
    },
  });

  const loadMoreMutation = useMutation({
    mutationFn: async (data: { grade: string; subject: string; topic: string; searchType: string }) => {
      const res = await apiRequest("POST", "/api/topic/youtube", data);
      return res.json() as Promise<{ videos: YoutubeVideo[] }>;
    },
    onSuccess: (data) => {
      setYoutubeVideos(prev => {
        const existingIds = new Set(prev.map(v => v.videoId));
        const newVideos = data.videos.filter(v => !existingIds.has(v.videoId));
        return [...prev, ...newVideos];
      });
      setMoreSearchDone(true);
    },
    onError: () => {
      toast({
        title: "Hata",
        description: "Daha fazla video yüklenemedi. Lütfen tekrar deneyin.",
        variant: "destructive",
      });
    },
  });

  const notesMutation = useMutation({
    mutationFn: async (data: { grade: string; subject: string; topic: string }) => {
      const res = await apiRequest("POST", "/api/topic/notes", data);
      return res.json() as Promise<{ notes: string }>;
    },
    onSuccess: (data) => {
      setLessonNotes(data.notes);
    },
    onError: () => {
      toast({
        title: "Hata",
        description: "Ders notu üretilemedi. Lütfen tekrar deneyin.",
        variant: "destructive",
      });
    },
  });

  const handleKonuSearch = () => {
    if (!konuTopic.trim()) {
      toast({
        title: "Eksik Bilgi",
        description: "Lütfen bir konu başlığı yazın!",
        variant: "destructive",
      });
      return;
    }
    if (!konuMode) {
      toast({
        title: "Seçim Yapın",
        description: "Lütfen Video veya Not seçeneğini seçin!",
        variant: "destructive",
      });
      return;
    }
    if (konuMode === "video") {
      setYoutubeVideos([]);
      setLessonNotes("");
      setMoreSearchDone(false);
      youtubeMutation.mutate({ grade: konuGrade, subject: konuSubject, topic: konuTopic, searchType: "channel" });
    } else if (konuMode === "not") {
      setLessonNotes("");
      setYoutubeVideos([]);
      notesMutation.mutate({ grade: konuGrade, subject: konuSubject, topic: konuTopic });
    }
  };

  const handleLoadMore = () => {
    loadMoreMutation.mutate({ grade: konuGrade, subject: konuSubject, topic: konuTopic, searchType: "general" });
  };

  const form = useForm<GenerateQuestionRequest>({
    resolver: zodResolver(generateQuestionSchema),
    defaultValues: {
      grade: "9",
      subject: "Matematik",
      topic: "",
      count: "5",
      difficulty: "medium",
    },
  });

  const selectedDifficulty = form.watch("difficulty") as "easy" | "medium" | "hard";

  const onSubmit = (data: GenerateQuestionRequest) => {
    if (!data.topic) {
      toast({
        title: "Eksik Bilgi",
        description: "Lütfen bir konu yazın!",
        variant: "destructive",
      });
      return;
    }

    setQuestions([]);
    setCurrentQuestionIndex(0);
    setUserAnswers({});
    setShowResult(false);
    setIsQuizFinished(false);

    generateMutation.mutate(data, {
      onSuccess: (response) => {
        setQuestions(response.questions);
        setTimeout(() => {
          document
            .getElementById("results-section")
            ?.scrollIntoView({ behavior: "smooth" });
        }, 100);
      },
    });
  };

  const currentQuestion = questions[currentQuestionIndex];
  const progress =
    questions.length > 0
      ? ((currentQuestionIndex + 1) / questions.length) * 100
      : 0;

  const handleOptionClick = (option: string) => {
    if (userAnswers[currentQuestion.number] || isQuizFinished) return;

    const optionLetter = option.trim().charAt(0).toUpperCase();
    setUserAnswers((prev) => ({
      ...prev,
      [currentQuestion.number]: optionLetter,
    }));
    setShowResult(true);
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      const prevIdx = currentQuestionIndex - 1;
      setCurrentQuestionIndex(prevIdx);
      setShowResult(!!userAnswers[questions[prevIdx].number]);
    }
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      const nextIdx = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIdx);
      setShowResult(!!userAnswers[questions[nextIdx].number]);
    } else {
      setIsQuizFinished(true);
    }
  };

  const handleReset = () => {
    setQuestions([]);
    setCurrentQuestionIndex(0);
    setUserAnswers({});
    setShowResult(false);
    setIsQuizFinished(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const score = useMemo(() => {
    let correct = 0;
    questions.forEach((q) => {
      if (userAnswers[q.number] === q.answer) {
        correct++;
      }
    });
    return {
      correct,
      incorrect: Object.keys(userAnswers).length - correct,
      total: questions.length,
    };
  }, [questions, userAnswers]);

  const getSubjectIcon = (subject: string) => {
    switch (subject) {
      case "Matematik":
        return <Calculator className="w-5 h-5 text-zinc-400" />;
      case "Fizik":
        return <Atom className="w-5 h-5 text-zinc-400" />;
      case "Kimya":
        return <FlaskConical className="w-5 h-5 text-zinc-400" />;
      case "Biyoloji":
        return <Dna className="w-5 h-5 text-zinc-400" />;
      default:
        return <BookOpen className="w-5 h-5 text-zinc-400" />;
    }
  };

  return (
    <div className="min-h-screen bg-black pb-20 font-body text-white">
      {/* Hero Header */}
      <div className="bg-zinc-900 border-b border-zinc-800">
        <div className="max-w-4xl mx-auto px-4 py-8 md:py-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex items-center justify-center p-3 bg-primary/20 rounded-2xl mb-6">
              <Sparkles className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-3xl md:text-5xl font-display font-bold text-white mb-4 tracking-tight">
              <span className="block text-primary mt-1">
                YAPAY ZEKA SORU ÜRETİCİ
              </span>
            </h1>
            <p className="text-lg text-zinc-400 max-w-2xl mx-auto">
              Modern eğitim için yeni nesil interaktif soru çözme asistanı.
              Konuyu seçin, testi başlatın ve anında öğrenin.
            </p>
          </motion.div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
        {/* Tab Toggle */}
        {!questions.length && (
          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-xl p-1.5 w-fit">
            <button
              data-testid="tab-soru"
              onClick={() => setActiveTab("soru")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                activeTab === "soru"
                  ? "bg-primary text-black shadow"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <PenLine className="w-4 h-4" />
              Soru Üretimi
            </button>
            <button
              data-testid="tab-konu"
              onClick={() => setActiveTab("konu")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                activeTab === "konu"
                  ? "bg-primary text-black shadow"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <FileText className="w-4 h-4" />
              Konu Anlatımı
            </button>
          </div>
        )}

        {/* Konu Anlatımı */}
        {activeTab === "konu" && (
          <motion.div
            key="konu-tab"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            {/* Form */}
            <CardCustom className="border-t-4 border-t-primary bg-zinc-900 border-zinc-800">
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Grade */}
                  <div className="space-y-2">
                    <label className="text-base font-semibold text-primary">Sınıf Seviyesi</label>
                    <select
                      data-testid="konu-grade-select"
                      value={konuGrade}
                      onChange={e => setKonuGrade(e.target.value)}
                      className="w-full h-12 bg-zinc-800 border border-zinc-700 rounded-md px-3 text-zinc-200 focus:outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      {["9", "10", "11", "12"].map(g => (
                        <option key={g} value={g}>{g}. Sınıf</option>
                      ))}
                    </select>
                  </div>
                  {/* Subject */}
                  <div className="space-y-2">
                    <label className="text-base font-semibold text-primary">Ders</label>
                    <select
                      data-testid="konu-subject-select"
                      value={konuSubject}
                      onChange={e => setKonuSubject(e.target.value)}
                      className="w-full h-12 bg-zinc-800 border border-zinc-700 rounded-md px-3 text-zinc-200 focus:outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      {["Matematik","Fizik","Kimya","Biyoloji","Türk Dili ve Edebiyatı","Tarih","Coğrafya","Felsefe","Din Kültürü"].map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Topic input */}
                <div className="space-y-2">
                  <label className="text-base font-semibold text-primary">Konu Başlığı</label>
                  <input
                    data-testid="konu-topic-input"
                    type="text"
                    value={konuTopic}
                    onChange={e => setKonuTopic(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleKonuSearch()}
                    placeholder="Örn: Üçgenler, Asitler ve Bazlar, Osmanlı Devleti..."
                    className="w-full h-12 bg-zinc-800 border border-zinc-700 rounded-md px-4 text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>

                {/* Mode selection */}
                <div className="space-y-2">
                  <label className="text-base font-semibold text-primary">İçerik Türü</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      data-testid="konu-mode-video"
                      onClick={() => setKonuMode("video")}
                      className={`flex items-center justify-center gap-3 h-14 rounded-xl border-2 font-semibold transition-all ${
                        konuMode === "video"
                          ? "bg-primary text-black border-primary"
                          : "bg-zinc-800 text-zinc-300 border-zinc-700 hover:border-primary/50"
                      }`}
                    >
                      <Youtube className="w-5 h-5" />
                      Video
                    </button>
                    <button
                      data-testid="konu-mode-not"
                      onClick={() => setKonuMode("not")}
                      className={`flex items-center justify-center gap-3 h-14 rounded-xl border-2 font-semibold transition-all ${
                        konuMode === "not"
                          ? "bg-primary text-black border-primary"
                          : "bg-zinc-800 text-zinc-300 border-zinc-700 hover:border-primary/50"
                      }`}
                    >
                      <FileText className="w-5 h-5" />
                      Not
                    </button>
                  </div>
                </div>

                {/* 12. sınıf video uyarısı */}
                {konuGrade === "12" && konuMode === "video" && (
                  <div className="flex items-center gap-2 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-yellow-400 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    12. sınıf için henüz video desteği bulunmuyor.
                  </div>
                )}

                <Button
                  data-testid="konu-search-btn"
                  onClick={handleKonuSearch}
                  disabled={
                    youtubeMutation.isPending ||
                    notesMutation.isPending ||
                    (konuGrade === "12" && konuMode === "video")
                  }
                  className="w-full h-14 text-lg font-bold bg-primary hover:bg-primary/90 text-black"
                >
                  {(youtubeMutation.isPending || notesMutation.isPending) ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      {notesMutation.isPending ? "Not hazırlanıyor..." : "Aranıyor..."}
                    </>
                  ) : (
                    <>
                      {konuMode === "not" ? (
                        <FileText className="mr-2 h-5 w-5" />
                      ) : (
                        <Search className="mr-2 h-5 w-5" />
                      )}
                      {konuMode === "not" ? "NOT OLUŞTUR" : "ARA"}
                    </>
                  )}
                </Button>
              </div>
            </CardCustom>

            {/* YouTube Results */}
            {youtubeVideos.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="space-y-4"
              >
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Youtube className="w-5 h-5 text-red-500" />
                  Bulunan Videolar
                  <span className="text-sm font-normal text-zinc-500">({youtubeVideos.length} sonuç)</span>
                </h3>
                <div className="grid grid-cols-1 gap-4">
                  {youtubeVideos.map(video => (
                    <a
                      key={video.videoId}
                      href={`https://www.youtube.com/watch?v=${video.videoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`video-card-${video.videoId}`}
                      className="flex gap-4 p-4 bg-zinc-900 border border-zinc-800 rounded-xl hover:border-primary/50 hover:bg-zinc-800/80 transition-all group"
                    >
                      <div className="relative shrink-0">
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          className="w-36 h-20 object-cover rounded-lg"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                          <PlayCircle className="w-8 h-8 text-white" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <p className="text-white font-semibold text-sm leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                          {video.title}
                        </p>
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs text-zinc-500">{video.channelTitle}</span>
                          <ExternalLink className="w-4 h-4 text-zinc-500 group-hover:text-primary transition-colors" />
                        </div>
                      </div>
                    </a>
                  ))}
                </div>

                {/* Daha Fazla butonu */}
                {!moreSearchDone && (
                  <Button
                    data-testid="load-more-videos-btn"
                    onClick={handleLoadMore}
                    disabled={loadMoreMutation.isPending}
                    variant="outline"
                    className="w-full h-12 border-zinc-700 bg-zinc-800 hover:bg-zinc-700 hover:border-primary/60 text-zinc-300 hover:text-white font-semibold transition-all"
                  >
                    {loadMoreMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Başka kanallar aranıyor...
                      </>
                    ) : (
                      <>
                        <Search className="mr-2 h-4 w-4" />
                        Daha Fazla — Başka Kanallardan Bul
                      </>
                    )}
                  </Button>
                )}
                {moreSearchDone && (
                  <p className="text-center text-sm text-zinc-600 py-2">
                    Tüm sonuçlar gösteriliyor.
                  </p>
                )}
              </motion.div>
            )}

            {/* No results */}
            {!youtubeMutation.isPending && youtubeMutation.isSuccess && youtubeVideos.length === 0 && (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <Youtube className="w-10 h-10 text-zinc-600" />
                <p className="text-zinc-500">Bu konu için video bulunamadı. Farklı anahtar kelimeler deneyin.</p>
              </div>
            )}

            {/* Notes loading skeleton */}
            {notesMutation.isPending && (
              <div className="space-y-3 py-4">
                {[...Array(6)].map((_, i) => (
                  <div
                    key={i}
                    className="h-4 bg-zinc-800 rounded animate-pulse"
                    style={{ width: `${85 - i * 8}%` }}
                  />
                ))}
              </div>
            )}

            {/* Lesson Notes Display */}
            {lessonNotes && !notesMutation.isPending && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <CardCustom className="border-t-4 border-t-primary bg-zinc-900 border-zinc-800">
                  <div
                    className="prose prose-invert prose-sm max-w-none
                      prose-headings:font-display prose-headings:text-primary
                      prose-h1:text-2xl prose-h1:mb-4
                      prose-h2:text-lg prose-h2:mt-6 prose-h2:mb-2 prose-h2:border-b prose-h2:border-zinc-700 prose-h2:pb-1
                      prose-h3:text-base prose-h3:text-zinc-200
                      prose-strong:text-yellow-300
                      prose-li:text-zinc-300 prose-p:text-zinc-300
                      prose-ul:my-2 prose-ol:my-2
                      prose-code:bg-zinc-800 prose-code:text-yellow-300 prose-code:px-1 prose-code:rounded
                      prose-hr:border-zinc-700"
                  >
                    <ReactMarkdown
                      remarkPlugins={[remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                    >
                      {lessonNotes}
                    </ReactMarkdown>
                  </div>
                </CardCustom>
              </motion.div>
            )}
          </motion.div>
        )}

        {activeTab === "soru" && !questions.length && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <CardCustom className="border-t-4 border-t-primary bg-zinc-900 border-zinc-800">
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="space-y-6"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="grade"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-semibold text-primary">
                            Sınıf Seviyesi
                          </FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                          >
                            <FormControl>
                              <SelectTrigger className="h-12 bg-zinc-800 border-zinc-700 focus:ring-primary/20 text-zinc-200">
                                <div className="flex items-center gap-3">
                                  <GraduationCap className="w-5 h-5 text-zinc-400" />
                                  <SelectValue placeholder="Sınıf seçiniz" />
                                </div>
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="bg-zinc-800 border-zinc-700 text-white">
                              {["9", "10", "11", "12"].map((grade) => (
                                <SelectItem
                                  key={grade}
                                  value={grade}
                                  className="cursor-pointer font-medium hover:bg-primary hover:text-black"
                                >
                                  {grade}. Sınıf
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="subject"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-semibold text-primary">
                            Ders
                          </FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                          >
                            <FormControl>
                              <SelectTrigger className="h-12 bg-zinc-800 border-zinc-700 focus:ring-primary/20 text-white">
                                <div className="flex items-center gap-3">
                                  {getSubjectIcon(field.value)}
                                  <SelectValue placeholder="Ders seçiniz" />
                                </div>
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="bg-zinc-800 border-zinc-700 text-white">
                              {[
                                "Matematik",
                                "Fizik",
                                "Kimya",
                                "Biyoloji",
                                "Tarih",
                                "Felsefe",
                                "İngilizce",
                                "Coğrafya",
                                "Türk Dili ve Edebiyatı",
                              ].map((subject) => (
                                <SelectItem
                                  key={subject}
                                  value={subject}
                                  className="cursor-pointer font-medium hover:bg-primary hover:text-black"
                                >
                                  <div className="flex items-center gap-2">
                                    {getSubjectIcon(subject)}
                                    {subject}
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <FormField
                      control={form.control}
                      name="topic"
                      render={({ field }) => (
                        <FormItem className="md:col-span-2">
                          <FormLabel className="text-base font-semibold text-primary">
                            Konu Başlığı
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input
                                placeholder="Örn: Trigonometri, Mol Kavramı, Hücre Bölünmesi..."
                                className="h-12 pl-11 bg-zinc-800 border-zinc-700 focus:ring-primary/20 text-white placeholder:text-zinc-500"
                                {...field}
                              />
                              <div className="absolute left-3 top-3.5 text-zinc-500 font-bold text-xs border border-zinc-700 rounded px-1.5 py-0.5">
                                Abc
                              </div>
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="count"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-semibold text-primary">
                            Soru Sayısı
                          </FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                          >
                            <FormControl>
                              <SelectTrigger className="h-12 bg-zinc-800 border-zinc-700 focus:ring-primary/20 text-white">
                                <SelectValue placeholder="Sayı seçiniz" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="bg-zinc-800 border-zinc-700 text-white">
                              {["5", "10", "15"].map((count) => (
                                <SelectItem
                                  key={count}
                                  value={count}
                                  className="cursor-pointer font-medium hover:bg-primary hover:text-black"
                                >
                                  {count} Soru
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  {/* ====================== ZORLUK SEVİYESİ - EN ALTA ====================== */}
                  <div className="pt-6">
                    <FormLabel className="text-base font-semibold text-primary block mb-4">
                      Zorluk Seviyesi
                    </FormLabel>
                    <div className="grid grid-cols-3 gap-3">
                      <Button
                        type="button"
                        onClick={() => form.setValue("difficulty", "easy")}
                        className={`h-14 text-lg font-medium transition-all ${
                          selectedDifficulty === "easy"
                            ? "bg-green-600 hover:bg-green-700 text-white border-green-500"
                            : "bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-300"
                        }`}
                        variant={
                          selectedDifficulty === "easy" ? "default" : "outline"
                        }
                      >
                        Kolay
                      </Button>

                      <Button
                        type="button"
                        onClick={() => form.setValue("difficulty", "medium")}
                        className={`h-14 text-lg font-medium transition-all ${
                          selectedDifficulty === "medium"
                            ? "bg-yellow-600 hover:bg-yellow-700 text-white border-yellow-500"
                            : "bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-300"
                        }`}
                        variant={
                          selectedDifficulty === "medium"
                            ? "default"
                            : "outline"
                        }
                      >
                        Orta
                      </Button>

                      <Button
                        type="button"
                        onClick={() => form.setValue("difficulty", "hard")}
                        className={`h-14 text-lg font-medium transition-all ${
                          selectedDifficulty === "hard"
                            ? "bg-red-600 hover:bg-red-700 text-white border-red-500"
                            : "bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-300"
                        }`}
                        variant={
                          selectedDifficulty === "hard" ? "default" : "outline"
                        }
                      >
                        Zor
                      </Button>
                    </div>
                  </div>
                  {/* ==================================================================== */}

                  <div className="pt-4">
                    <Button
                      type="submit"
                      className="w-full h-14 text-lg font-bold bg-primary text-black hover:bg-primary/90 shadow-lg shadow-primary/20 transition-all duration-300 hover:scale-[1.01] rounded-xl"
                      disabled={generateMutation.isPending}
                    >
                      {generateMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                          Gemini soruları üretiyor...
                        </>
                      ) : (
                        <>
                          <Sparkles className="mr-2 h-5 w-5" />
                          TESTİ BAŞLAT
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
            </CardCustom>
          </motion.div>
        )}

        {/* Quiz Interface */}
        {questions.length > 0 && currentQuestion && !isQuizFinished && (
          <div id="results-section" className="space-y-6">
            <div className="flex flex-col gap-4 mb-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-zinc-500 uppercase tracking-wider">
                  Soru {currentQuestionIndex + 1} / {questions.length}
                </span>
                <span className="text-sm font-bold text-primary">
                  %{Math.round(progress)} Tamamlandı
                </span>
              </div>
              <Progress value={progress} className="h-2 bg-zinc-800" />
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentQuestionIndex}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
              >
                <CardCustom className="border-t-4 border-t-primary bg-zinc-900 border-zinc-800 shadow-xl">
                  {currentQuestion.imageUrl && (
                    <div className="mb-6 rounded-lg overflow-hidden border border-zinc-800">
                      <img
                        src={currentQuestion.imageUrl}
                        alt={`Soru ${currentQuestion.number} Görseli`}
                        className="w-full h-auto object-contain bg-zinc-800/50"
                      />
                    </div>
                  )}

                  <div className="prose prose-invert prose-lg max-w-none mb-8 text-white prose-p:text-white prose-strong:text-white">
                    <ReactMarkdown
                      remarkPlugins={[remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                      components={{
                        p: ({ node, ...props }) => (
                          <p
                            className="text-white leading-relaxed font-medium mb-4"
                            style={{ color: "#ffffff" }}
                            {...props}
                          />
                        ),
                        strong: ({ node, ...props }) => (
                          <strong className="font-bold text-white" style={{ color: "#ffffff" }} {...props} />
                        ),
                      }}
                    >
                      {currentQuestion.text || ""}
                    </ReactMarkdown>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {currentQuestion.options?.map((option, idx) => {
                      const optionLetter = option
                        .trim()
                        .charAt(0)
                        .toUpperCase();
                      const isSelected =
                        userAnswers[currentQuestion.number] === optionLetter;
                      const isCorrect = currentQuestion.answer === optionLetter;
                      const hasAnswered = !!userAnswers[currentQuestion.number];

                      let variantClass =
                        "bg-zinc-800/50 border-zinc-700 hover:border-primary hover:bg-primary/10 text-zinc-300";

                      if (hasAnswered) {
                        if (isCorrect) {
                          variantClass =
                            "bg-green-900/20 border-green-500 text-green-400 shadow-sm";
                        } else if (isSelected) {
                          variantClass =
                            "bg-red-900/20 border-red-500 text-red-400 shadow-sm";
                        } else {
                          variantClass =
                            "bg-zinc-900 border-zinc-800 opacity-40 text-zinc-500";
                        }
                      }

                      return (
                        <button
                          key={idx}
                          onClick={() => handleOptionClick(option)}
                          disabled={hasAnswered}
                          className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-200 font-medium flex items-center gap-3 ${variantClass} ${!hasAnswered && "active:scale-[0.98]"}`}
                        >
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold shrink-0
                            ${
                              hasAnswered && isCorrect
                                ? "bg-green-500 text-black"
                                : hasAnswered && isSelected && !isCorrect
                                  ? "bg-red-500 text-white"
                                  : "bg-zinc-700 text-zinc-300"
                            }`}
                          >
                            {optionLetter}
                          </span>
                          <span className="flex-1">
                            <ReactMarkdown
                              remarkPlugins={[remarkMath]}
                              rehypePlugins={[rehypeKatex]}
                              components={{
                                p: ({ node, ...props }) => <span {...props} />,
                              }}
                            >
                              {option.substring(3)}
                            </ReactMarkdown>
                          </span>
                          {hasAnswered && isCorrect && (
                            <CheckCircle2 className="w-5 h-5 text-green-500" />
                          )}
                          {hasAnswered && isSelected && !isCorrect && (
                            <XCircle className="w-5 h-5 text-red-500" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <AnimatePresence>
                    {showResult && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-8 p-6 rounded-2xl bg-zinc-800/50 border border-zinc-700"
                      >
                        <div className="flex items-start gap-4">
                          <div
                            className={`p-2 rounded-full ${userAnswers[currentQuestion.number] === currentQuestion.answer ? "bg-green-500/20" : "bg-red-500/20"}`}
                          >
                            {userAnswers[currentQuestion.number] ===
                            currentQuestion.answer ? (
                              <CheckCircle2 className="w-6 h-6 text-green-500" />
                            ) : (
                              <XCircle className="w-6 h-6 text-red-500" />
                            )}
                          </div>
                          <div>
                            <h4 className="font-bold text-white">
                              {userAnswers[currentQuestion.number] ===
                              currentQuestion.answer
                                ? "Tebrikler, Doğru!"
                                : `Yanlış. Doğru Cevap: ${currentQuestion.answer}`}
                            </h4>
                            <div className="text-zinc-400 text-sm mt-1 leading-relaxed">
                              <ReactMarkdown
                                remarkPlugins={[remarkMath]}
                                rehypePlugins={[rehypeKatex]}
                                components={{
                                  p: ({ node, ...props }) => <p className="m-0" {...props} />,
                                }}
                              >
                                {currentQuestion.solution || ""}
                              </ReactMarkdown>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* İleri / Geri Navigasyon Tuşları */}
                  <div className="flex items-center gap-3 mt-6 pt-4 border-t border-zinc-800">
                    <Button
                      onClick={handlePrev}
                      disabled={currentQuestionIndex === 0}
                      variant="outline"
                      className="flex-1 h-12 border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700 hover:text-white disabled:opacity-40 font-bold rounded-xl"
                    >
                      <ChevronLeft className="mr-2 w-5 h-5" />
                      Geri
                    </Button>
                    <Button
                      onClick={handleNext}
                      className="flex-1 h-12 bg-primary hover:bg-primary/90 text-black font-bold rounded-xl"
                    >
                      {currentQuestionIndex === questions.length - 1
                        ? "Testi Bitir"
                        : "İleri"}
                      <ChevronRight className="ml-2 w-5 h-5" />
                    </Button>
                  </div>
                </CardCustom>
              </motion.div>
            </AnimatePresence>
          </div>
        )}

        {/* Results Screen */}
        {isQuizFinished && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-8 py-12"
          >
            <div className="relative inline-block">
              <div className="w-32 h-32 bg-primary/20 rounded-full flex items-center justify-center mb-4">
                <Trophy className="w-16 h-16 text-primary animate-bounce" />
              </div>
              <div className="absolute -top-2 -right-2 bg-primary text-black text-xs font-bold px-2 py-1 rounded-full shadow-sm">
                TAMAMLANDI
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-3xl font-bold text-white">Test Sonucu</h2>
              <p className="text-zinc-400">Harika bir iş çıkardın!</p>
            </div>

            <div className="grid grid-cols-3 gap-4 max-w-md mx-auto">
              <div className="bg-zinc-900 p-4 rounded-2xl border-2 border-zinc-800 shadow-sm">
                <div className="text-2xl font-bold text-primary">
                  {score.total}
                </div>
                <div className="text-xs font-bold text-zinc-500 uppercase">
                  Toplam
                </div>
              </div>
              <div className="bg-green-900/20 p-4 rounded-2xl border-2 border-green-900/50 shadow-sm">
                <div className="text-2xl font-bold text-green-500">
                  {score.correct}
                </div>
                <div className="text-xs font-bold text-green-700 uppercase">
                  Doğru
                </div>
              </div>
              <div className="bg-red-900/20 p-4 rounded-2xl border-2 border-red-900/50 shadow-sm">
                <div className="text-2xl font-bold text-red-500">
                  {score.incorrect}
                </div>
                <div className="text-xs font-bold text-red-700 uppercase">
                  Yanlış
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
              <Button
                onClick={handleReset}
                variant="outline"
                className="h-14 px-8 text-lg font-bold border-2 border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white rounded-xl"
              >
                <RotateCcw className="mr-2 w-5 h-5" />
                YENİ TEST BAŞLAT
              </Button>
            </div>
          </motion.div>
        )}

        <motion.footer
          className="text-center pt-8 border-t border-zinc-800 mt-12"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <div className="inline-flex items-center justify-center gap-2 text-zinc-500 font-medium mb-2"></div>
        </motion.footer>
      </div>
    </div>
  );
}
