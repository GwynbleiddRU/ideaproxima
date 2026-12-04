export interface ClassifierInput {
  text: string;
  language: string;
  surface: string;
}
export interface ClassifierResult {
  label: "safe" | "controversial" | "unsafe";
  categories: string[];
  scores: Record<string, number>;
  inputTokens?: number;
}
export interface ModerationClassifier {
  readonly id: string;
  classify(input: ClassifierInput): Promise<ClassifierResult | null>;
  healthy(): Promise<boolean>;
}

export const none: ModerationClassifier = {
  id: "none",
  healthy: async () => true,
  classify: async () => null,
};
export const fake: ModerationClassifier = {
  id: "fake@1",
  healthy: async () => true,
  async classify({ text }) {
    const label = text.includes("[unsafe]") ? "unsafe" : text.includes("[review]") ? "controversial" : "safe";
    return { label, categories: label === "safe" ? [] : ["Unethical Acts"], scores: { [label]: 1 } };
  },
};
