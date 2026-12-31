const analyzeUrl = (url: string) => {
  const suspiciousKeywords = [
    "free",
    "win",
    "offer",
    "login",
    "click",
    "verify",
    "gift",
    "bank",
    "account",
    "security",
    "update",
    "urgent",
    "limited",
    "expire",
    "confirm",
    "validate",
    "suspend",
    "unlock",
    "claim",
    "bonus",
    "prize",
    "congratulations",
    "selected",
    "winner",
    "immediate",
  ];

  const highRiskKeywords = [
    "paypal-",
    "amazon-",
    "apple-",
    "microsoft-",
    "google-",
    "facebook-",
    "instagram-",
    "twitter-",
    "linkedin-",
    "secure-",
    "update-",
    "verification-",
    "support-",
  ];

  const shorteners = ["bit.ly", "tinyurl.com", "short.link", "ow.ly", "t.co"];

  const lowerUrl = url.toLowerCase();
  const foundKeywords = suspiciousKeywords.filter((keyword) => lowerUrl.includes(keyword));
  const hasHighRiskKeywords = highRiskKeywords.some((keyword) => lowerUrl.includes(keyword));
  const isShortened = shorteners.some((shortener) => lowerUrl.includes(shortener));

  return {
    isSuspicious: foundKeywords.length > 0 || hasHighRiskKeywords || isShortened,
    suspiciousKeywords: foundKeywords,
    hasHttps: url.startsWith("https://"),

    reputation: hasHighRiskKeywords
      ? ("bad" as const)
      : isShortened
        ? ("unknown" as const)
        : ("good" as const),
  };
};

const analyzeEmail = (email: string) => {
  const commonProviders = ["gmail.com", "outlook.com", "yahoo.com", "hotmail.com", "mail.com"];
  const suspiciousPatterns = [
    "support",
    "help",
    "admin",
    "secure",
    "info",
    "noreply",
    "service",
    "team",
    "hr",
  ];
  const legitimateDomains = [
    "paypal.com",
    "amazon.com",
    "apple.com",
    "microsoft.com",
    "google.com",
  ];

  const [localPart, domain] = email.toLowerCase().split("@");
  const isCommonProvider = commonProviders.includes(domain);
  const foundPatterns = suspiciousPatterns.filter((pattern) => localPart.includes(pattern));

  // Check for typosquatting
  const isTyposquatting = legitimateDomains.some((legitDomain) => {
    const similarity = calculateSimilarity(domain, legitDomain);
    return similarity > 0.7 && similarity < 1;
  });

  return {
    isSuspicious: (isCommonProvider && foundPatterns.length > 0) || isTyposquatting,

    isTyposquatting,
    isCommonProvider,
    suspiciousPatterns: foundPatterns,
  };
};

const analyzeEmailContent = (subject: string, body: string) => {
  const urgencyWords = [
    "urgent",
    "immediate",
    "asap",
    "expires",
    "limited time",
    "act now",
    "hurry",
  ];
  const threatWords = ["suspend", "terminate", "block", "freeze", "legal action", "consequences"];
  const personalInfoWords = [
    "ssn",
    "social security",
    "password",
    "pin",
    "account number",
    "credit card",
  ];
  const financialWords = ["payment", "refund", "transaction", "billing", "invoice", "tax", "irs"];

  const fullText = `${subject} ${body}`.toLowerCase();

  const urgencyCount = urgencyWords.filter((word) => fullText.includes(word)).length;
  const threatCount = threatWords.filter((word) => fullText.includes(word)).length;
  const personalInfoCount = personalInfoWords.filter((word) => fullText.includes(word)).length;
  const financialCount = financialWords.filter((word) => fullText.includes(word)).length;

  // Grammar analysis (simple check for common mistakes)
  const grammarIssues = [
    /\b(recieve|recive)\b/gi, // receive misspelled
    /\b(seperate|seprate)\b/gi, // separate misspelled
    /\b(occured|ocurred)\b/gi, // occurred misspelled
    /[.!?]\s*[a-z]/g, // lowercase after punctuation
    /\s{2,}/g, // multiple spaces
  ];

  const grammarErrors = grammarIssues.reduce((count, pattern) => {
    const matches = fullText.match(pattern);
    return count + (matches ? matches.length : 0);
  }, 0);

  const grammarScore = Math.max(0, 100 - grammarErrors * 10);

  return {
    urgencyLevel:
      urgencyCount >= 3
        ? ("high" as const)
        : urgencyCount >= 1
          ? ("medium" as const)
          : ("low" as const),
    hasPersonalInfoRequest: personalInfoCount > 0,
    hasFinancialRequest: financialCount > 0,
    hasThreatLanguage: threatCount > 0,
    grammarScore,
  };
};

const calculateSimilarity = (str1: string, str2: string): number => {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;

  if (longer.length === 0) return 1.0;

  const editDistance = getEditDistance(longer, shorter);
  return (longer.length - editDistance) / longer.length;
};

const getEditDistance = (str1: string, str2: string): number => {
  const matrix = Array(str2.length + 1)
    .fill(null)
    .map(() => Array(str1.length + 1).fill(null));

  for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
  for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

  for (let j = 1; j <= str2.length; j++) {
    for (let i = 1; i <= str1.length; i++) {
      const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[j][i] = Math.min(
        matrix[j][i - 1] + 1,
        matrix[j - 1][i] + 1,
        matrix[j - 1][i - 1] + indicator,
      );
    }
  }

  return matrix[str2.length][str1.length];
};

export function inspect(sender: string, url: string, subject: string, body: string) {
  const urlAnalysis = analyzeUrl(url),
    emailAnalysis = analyzeEmail(sender),
    contentAnalysis = body ? analyzeEmailContent(subject, body) : null;
  let score = 0;
  if (urlAnalysis.isSuspicious) score += 30;
  if (emailAnalysis.isSuspicious) score += 25;
  if (!urlAnalysis.hasHttps && url) score += 10;
  if (urlAnalysis.reputation === "bad") score += 15;
  if (emailAnalysis.isTyposquatting) score += 20;

  // Add content analysis scoring
  if (contentAnalysis) {
    if (contentAnalysis.urgencyLevel === "high") score += 20;
    if (contentAnalysis.hasPersonalInfoRequest) score += 15;
    if (contentAnalysis.hasFinancialRequest) score += 10;
    if (contentAnalysis.hasThreatLanguage) score += 15;
    if (contentAnalysis.grammarScore < 60) score += 10;
  }

  // Determine overall result
  const warnings = [
    url && !urlAnalysis.hasHttps && "No HTTPS prefix in the supplied URL",
    urlAnalysis.isSuspicious && "Link contains a shortener or a flagged pattern",
    ...urlAnalysis.suspiciousKeywords.map((k) => "URL keyword: " + k),
    emailAnalysis.isTyposquatting && "Sender domain resembles a known domain",
    ...emailAnalysis.suspiciousPatterns.map((k) => "Sender keyword: " + k),
    contentAnalysis?.urgencyLevel === "high" && "Multiple urgent phrases",
    contentAnalysis?.hasPersonalInfoRequest && "Personal information request",
    contentAnalysis?.hasFinancialRequest && "Payment or billing language",
    contentAnalysis?.hasThreatLanguage && "Threatening language",
    contentAnalysis && contentAnalysis.grammarScore < 60 && "Repeated spelling or spacing issues",
  ].filter((item): item is string => typeof item === "string" && !!item);
  return {
    status:
      score >= 70
        ? ("malicious" as const)
        : score >= 35
          ? ("suspicious" as const)
          : ("inconclusive" as const),
    warnings,
    verdict: "Local pattern checks only. Use the dedicated scanners for a model assessment.",
  };
}
