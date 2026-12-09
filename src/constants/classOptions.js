export const BRANCH_OPTIONS = [
  "cse",
  "ece",
  "cai",
  "cad",
  "aiml",

  "eee",
  "ai",
  "civil",
  "mechanical",
];

export const CLASS_OPTIONS = {
  cse: ["cse-a", "cse-b", "cse-c", "cse-d", "cse-e", "cse-f"],
  ece: ["ece-a", "ece-b", "ece-c", "ece-d"],
  cai: ["cai-a", "cai-b","cai-c"],
  cad: ["cad-a", "cad-b", ],
  aiml: ["aiml-a", "aiml-b", "aiml-c"],
 
  eee: ["eee"],
  ai: ["ai-a", "ai-b"],
  civil: ["civil"],
  mechanical: ["mechanical"],
};

export const getBranchFromClass = (className = "") => {
  const value = String(className).trim().toLowerCase();
  if (!value) return "";
  return value.includes("-") ? value.split("-")[0] : value;
};

export const getClassOptionsForBranch = (branch = "") => {
  const key = String(branch || "").trim().toLowerCase();
  return CLASS_OPTIONS[key] || [];
};
