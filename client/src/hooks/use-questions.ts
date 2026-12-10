import { useMutation } from "@tanstack/react-query";
import { api, type GenerateQuestionRequest } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

export function useGenerateQuestions() {
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: GenerateQuestionRequest) => {
      // Validate input before sending using the shared schema
      // In a real app, this might be handled by a form library, but good to be safe
      const validated = api.questions.generate.input.parse(data);

      const res = await fetch(api.questions.generate.path, {
        method: api.questions.generate.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Sorular üretilirken bir hata oluştu");
      }

      return api.questions.generate.responses[200].parse(await res.json());
    },
    onError: (error) => {
      toast({
        title: "Hata",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
