// PhishGuard Gmail Content Script v3.0
// Detects phishing emails directly in Gmail — only when an email is open
// Specialized for Indian university internship scams

const SUSPICIOUS_KEYWORDS = [
  // Payment related
  "pay",
  "payment",
  "fee",
  "processing fee",
  "₹",
  "rupees",
  "training fee",
  "training fee is applicable",
  "mentor charges",
  "fee scholarship",

  // Urgency tactics
  "urgent",
  "immediately",
  "asap",
  "final call",
  "last chance",
  "final window",
  "final batch",
  "limited seats",
  "seats are filling",
  "apply before registrations close",
  "no further extensions",
  "closing soon",
  "deadline alert",

  // Action requests
  "click here",
  "click the link",
  "verify now",
  "confirm now",
  "apply now",
  "fill out the form asap",
  "complete your enrollment",
  "enrollment process",

  // Selection claims
  "congratulations",
  "you have won",
  "selected",
  "shortlisted",
  "shortlisted for",
  "pleased to inform you",
  "been shortlisted",

  // Document requests
  "aadhaar",
  "pan card",
  "bank details",
  "account number",
  "send documents",
  "share your",
  "id proof",

  // Too good to be true
  "guaranteed",
  "100% placement",
  "placement guarantee",
  "lifetime job assistance",
  "stipend upto",
  "stipend up to",
  "free tablet",
  "co-branded certificate",

  // Fake program names
  "job bridge program",
  "digital bridge program",
  "edulet tablet",
  "smart edulet",
  "blu ai",
  "smart labs",
  "prepfree platform",

  // Fake organizations
  "unlox academy",
  "shikshavertex",
  "shiksha vertex",
  "smarted innovations",
  "skill vertex",
  "skillvertex",

  // Fake collaboration claims
  "powered by ibm",
  "ibm powered",
  "ibm training",
  "microsoft internship",
  "in collaboration with meity",
  "nasscom",
  "aicte approved",
  "vtu approved",

  // Campus scam patterns
  "campus outreach campaign",
  "scholarship campaign",
  "campus engagement team",
  "scholarship code",
  "use code",
  "avail discount",

  // Generic internship scam
  "certificate",
  "internship opportunity",
  "exclusive opportunity",
  "specially designed for",
  "mandatory internship",
];

// Fake internship scam domains targeting Indian students
const SUSPICIOUS_DOMAINS = [
  // Known scam domains from user reports
  "shikshavertex.in",
  "unloxacademy.com",
  "smartedinnovations.com",
  "skillvertex.com",
  "edusera.org",
  "edulyt.in",

  // Fake internship sites (already blocked)
  "systemtron.in",
  "codsoft.in",
  "oasisinfobyte.com",
  "bharatintern.live",
  "internpe.in",
  "letsintern.in",
  "vaultofcodes.com",
  "theinternbuddy.com",
  "sparkfoundation.org",
  "synapseinterns.com",
  "coderscave.com",
  "intrainternship.tech",
  "futureinternship.in",
  "virtualintern.in",
  "youthopp.in",
  "careerbuddy.online",
  "trainwithcode.in",
  "prodigyinfotech.dev",
  "cognifyz.com",
  "infyinternshiphub.com",
  "codealpha.tech",
  "mainflow.in",
  "interncareerhub.com",
  "interncareerpath.tech",
  "codersdata.in",
  "upskillintern.in",
  "codeclause.com",
  "technohacks.in",
  "thecodex.in",

  // Generic suspicious domains
  "internmail.cc",
  "careers-meta.org",
  "hr-google.com",
  "careerupdate.online",
  "urgent-offer.net",
  "jobs-securelink.co",
  "intern-portal.org",
  "verify-now.info",
  "intern-checks.net",
  "internship-certificate.xyz",
  "internshipoffer.tech",
  "careers-ms.net",
  "intern-recruiter.co",
  "google-careers.online",
  "join-appleinterns.org",
  "tesla-careerhub.info",
  "intern-meta-program.net",
  "student-careerconnect.com",
  "netflixintern-portal.com",
  "linkedinterns.work",
];

// Only trust emails FROM these exact domains
const LEGITIMATE_DOMAINS = [
  "google.com",
  "microsoft.com",
  "amazon.com",
  "apple.com",
  "meta.com",
  "facebook.com",
  "netflix.com",
  "adobe.com",
  "ibm.com",
  "intel.com",
  "nvidia.com",
  "oracle.com",
  "sap.com",
  "infosys.com",
  "tcs.com",
  "wipro.com",
  "accenture.com",
  "deloitte.com",
  "pwc.com",
  "kpmg.com",
  // Indian universities - these are LEGITIMATE
  "nmamit.in",
  "nitte.edu.in",
];

// Patterns that indicate scam even with personal Gmail accounts
const SCAM_PATTERNS = [
  /job\s*bridge\s*program/i,
  /digital\s*bridge\s*program/i,
  /vtu\s*approved\s*internship/i,
  /edulet\s*tablet/i,
  /unlox\s*academy/i,
  /shiksha\s*vertex/i,
  /smarted\s*innovations/i,
  /ibm\s*training\s*&\s*internship/i,
  /ibm\s*powered\s*internship/i,
  /microsoft\s*internship\s*program/i,
  /stipend\s*upto?\s*\d+k/i,
  /100%\s*placement/i,
  /scholarship\s*code:\s*\w+/i,
  /training\s*fee\s*(is|are)?\s*applicable/i,
  /mentor\s*charges\s*(are|is)?\s*applicable/i,
  /collaboration\s*with\s*(meity|nasscom)/i,
  /powered\s*by\s*(ibm|microsoft|google)/i,
  /final\s*call\s*[–-]\s*limited\s*seats/i,
  /complete\s*(your|the)\s*enrollment\s*(process)?/i,
  /all\s*shortlisted\s*students/i,
  /campus\s*(outreach|engagement)\s*(campaign|team)/i,
];

let lastAnalyzedEmail = null;
let warningBanner = null;

// Returns true only when the user is viewing an actual email (not inbox/home)
function isInsideEmailView() {
  const hash = location.hash;
  // Gmail email URLs contain: #inbox/messageId, #sent/messageId, etc.
  // They always have a second segment after the folder name
  const parts = hash.replace("#", "").split("/");
  // Home screen is just #inbox or #all or nothing — no message ID segment
  if (parts.length < 2) return false;
  // The message ID is a long hex string (at least 10 chars)
  const msgId = parts[parts.length - 1];
  return msgId.length >= 10 && /^[a-zA-Z0-9_+%-]+$/.test(msgId);
}

function analyzeEmailContent() {
  // Only analyze when the user has actually opened an email
  if (!isInsideEmailView()) {
    removeWarningBanner();
    return;
  }

  // Get email content - try multiple selectors
  const emailBody =
    document.querySelector(".a3s.aiL") ||
    document.querySelector("[data-message-id]") ||
    document.querySelector(".ii.gt") ||
    document.querySelector('[role="listitem"]') ||
    document.querySelector('[role="main"]');

  if (!emailBody) {
    return;
  }

  const emailText = emailBody.innerText.toLowerCase();
  const emailTextOriginal = emailBody.innerText; // Keep original for regex

  // Check if already analyzed this email
  const emailId = document.location.href;
  if (lastAnalyzedEmail === emailId) {
    return;
  }
  lastAnalyzedEmail = emailId;

  // ── Sender extraction ──────────────────────────────────────────────
  // Scope to the OPEN email's header area to avoid stale data from prev email
  let senderEmail = "";
  let senderDomain = "";

  // The open email's header lives inside elements like .ha, .hP parent, .nH
  // Try scoped querySelectorAll inside the email thread container first
  const emailThread =
    document.querySelector(".ha") ||
    document.querySelector(".adn.ads") ||
    document.querySelector("[data-message-id]");

  // Attributes that Gmail uses for the actual email address
  const attrCandidates = ["email", "data-hovercard-id"];
  // Prioritize .gD which is the true sender header element in Gmail!
  const scopedSelectors = [
    ".gD[email]",
    "h3 span[email]",
    "span[email]",
    ".go[email]",
    '[data-hovercard-id*="@"]',
  ];

  outer: for (const sel of scopedSelectors) {
    // Prefer elements scoped to the open email header
    const elements = (emailThread || document).querySelectorAll(sel);
    for (const el of elements) {
      for (const attr of attrCandidates) {
        const val = el.getAttribute(attr) || "";
        if (val.includes("@") && !val.startsWith("http")) {
          senderEmail = val.trim();
          senderDomain = senderEmail.split("@")[1] || "";
          break outer;
        }
      }
    }
  }

  // Fallback: regex-scan the header text
  if (!senderEmail) {
    const headerEl =
      document.querySelector(".ha") ||
      document.querySelector(".gE.iv.gt") ||
      document.querySelector(".hP")?.closest(".ha");
    if (headerEl) {
      const m = headerEl.innerText.match(/[\w.+%-]+@[\w.-]+\.[a-z]{2,}/i);
      if (m) {
        senderEmail = m[0].trim();
        senderDomain = senderEmail.split("@")[1] || "";
      }
    }
  }

  // Clean up sender email (sometimes it includes < > brackets)
  if (senderEmail) {
    senderEmail = senderEmail.replace(/[<>]/g, "").trim();
    senderDomain = senderEmail.split("@")[1] || "";
  }

  // ── Whitelist check — NMAMIT / NITTE trusted domains & emails ───────────────
  // Emails from these legitimate college domains and specific emails will NOT show a warning banner
  // This prevents legitimate institutional emails from triggering false alarms
  const ALWAYS_SAFE_DOMAINS = ["nmamit.in", "nitte.edu.in"];
  const ALWAYS_SAFE_EMAILS = ["placement@nmamit.in"]; // Explicitly safe sender

  const isFromCollegeDomain =
    senderDomain &&
    ALWAYS_SAFE_DOMAINS.some((d) => senderDomain.toLowerCase().endsWith(d.toLowerCase()));
  const isSafeEmail =
    senderEmail &&
    ALWAYS_SAFE_EMAILS.some((e) => senderEmail.toLowerCase().includes(e.toLowerCase()));

  if (isFromCollegeDomain || isSafeEmail) {
    removeWarningBanner();
    return; // Skip all analysis and banner for college domains/emails
  }

  // Analyze for phishing indicators
  const analysis = {
    suspiciousKeywords: [],
    matchedScamPatterns: [],
    isSuspiciousDomain: false,
    isPersonalGmailScam: false,
    isLegitimate: false,
    riskScore: 0,
    reasons: [],
  };

  // Check keywords
  SUSPICIOUS_KEYWORDS.forEach((keyword) => {
    if (emailText.includes(keyword.toLowerCase())) {
      analysis.suspiciousKeywords.push(keyword);
      analysis.riskScore += 8;
    }
  });

  // Check scam patterns (regex) - HIGH PRIORITY
  SCAM_PATTERNS.forEach((pattern) => {
    if (pattern.test(emailTextOriginal)) {
      analysis.matchedScamPatterns.push(pattern.source);
      analysis.riskScore += 25; // High score for known scam patterns
    }
  });

  // Check for personal Gmail sending corporate-style internship emails
  if (
    senderDomain === "gmail.com" &&
    (emailText.includes("internship") ||
      emailText.includes("shortlisted") ||
      emailText.includes("enrollment") ||
      emailText.includes("program"))
  ) {
    analysis.isPersonalGmailScam = true;
    analysis.riskScore += 35;
    analysis.reasons.push("Personal Gmail sending internship offers (common scam pattern)");
  }

  // Check sender domain
  if (senderDomain) {
    if (SUSPICIOUS_DOMAINS.some((d) => senderDomain.includes(d))) {
      analysis.isSuspiciousDomain = true;
      analysis.riskScore += 50;
      analysis.reasons.push(`Known scam domain: ${senderDomain}`);
    }

    // Check for shikshavertex pattern (name_name@shikshavertex.in)
    if (senderDomain.includes("shikshavertex") || senderDomain.includes("skillvertex")) {
      analysis.riskScore += 60;
      analysis.reasons.push("ShikshaVertex/SkillVertex scam domain detected");
    }

    if (LEGITIMATE_DOMAINS.some((d) => senderDomain.endsWith(d))) {
      analysis.isLegitimate = true;
      analysis.riskScore = Math.max(0, analysis.riskScore - 30);
    }
  }

  // Check for payment requests with internship context
  if (
    (emailText.includes("fee") || emailText.includes("payment") || emailText.includes("charges")) &&
    (emailText.includes("internship") ||
      emailText.includes("training") ||
      emailText.includes("program"))
  ) {
    analysis.riskScore += 45;
    analysis.reasons.push("Requires payment for internship (legitimate internships are FREE)");
  }

  // Check for urgency tactics
  if (
    emailText.includes("urgent") ||
    emailText.includes("immediately") ||
    emailText.includes("final call") ||
    emailText.includes("final batch") ||
    emailText.includes("limited seats") ||
    emailText.includes("last chance")
  ) {
    analysis.riskScore += 25;
    analysis.reasons.push("Uses aggressive urgency tactics");
  }

  // Check for document requests
  if (
    emailText.includes("aadhaar") ||
    emailText.includes("pan card") ||
    emailText.includes("id proof")
  ) {
    analysis.riskScore += 30;
    analysis.reasons.push("Requests sensitive documents");
  }

  // Check for fake collaboration claims
  if (
    (emailText.includes("meity") || emailText.includes("nasscom") || emailText.includes("aicte")) &&
    (emailText.includes("internship") || emailText.includes("training"))
  ) {
    analysis.riskScore += 30;
    analysis.reasons.push("Claims fake govt/industry collaboration");
  }

  // Check for scholarship code pattern (scam indicator)
  if (
    /scholarship\s*code/i.test(emailTextOriginal) ||
    /use\s*code:\s*\w+/i.test(emailTextOriginal)
  ) {
    analysis.riskScore += 35;
    analysis.reasons.push('Contains "scholarship code" (common scam tactic)');
  }

  // Check for "100% placement" or "guaranteed" claims
  if (emailText.includes("100% placement") || emailText.includes("placement guarantee")) {
    analysis.riskScore += 40;
    analysis.reasons.push("Claims 100% placement guarantee (unrealistic)");
  }

  // Check for free tablet / device promises
  if (
    emailText.includes("tablet") &&
    (emailText.includes("free") || emailText.includes("receive"))
  ) {
    analysis.riskScore += 30;
    analysis.reasons.push("Promises free device (bait tactic)");
  }

  // Check for mass BCC pattern (to bcc: me)
  const emailHeader = document.querySelector(".iw") || document.querySelector(".gE");
  if (emailHeader && emailHeader.innerText.toLowerCase().includes("bcc:")) {
    analysis.riskScore += 15;
    analysis.reasons.push("Sent as BCC (mass email)");
  }

  // Add scam pattern reasons
  if (analysis.matchedScamPatterns.length > 0) {
    analysis.reasons.push(`Matches ${analysis.matchedScamPatterns.length} known scam patterns`);
  }

  // Collect top suspicious keywords found (up to 8 for display)
  analysis.topKeywords = analysis.suspiciousKeywords.slice(0, 8);
  if (analysis.suspiciousKeywords.length > 0) {
    analysis.reasons.push(
      `Contains ${analysis.suspiciousKeywords.length} suspicious keyword${analysis.suspiciousKeywords.length > 1 ? "s" : ""}`,
    );
  }

  // Cap risk score at 100
  analysis.riskScore = Math.min(analysis.riskScore, 100);

  // Show warning if suspicious (lowered threshold for better detection)
  if (analysis.riskScore >= 25) {
    showPhishingWarning(analysis, senderEmail);
  } else {
    removeWarningBanner();
  }
}

function showPhishingWarning(analysis, senderEmail) {
  removeWarningBanner();
  warningBanner = document.createElement("aside");
  warningBanner.id = "phishguard-warning";
  warningBanner.setAttribute("role", "alert");
  warningBanner.style.cssText =
    "font:14px/1.6 Arial,sans-serif;margin:12px 0;padding:16px;background:#0a0a0a;border:1px solid #404040;color:#fafafa;border-radius:8px;overflow-wrap:anywhere";
  const high = analysis.riskScore >= 50;
  const title = document.createElement("strong");
  title.style.color = high ? "#ff7474" : "#f59e0b";
  title.textContent = high ? "PhishGuard ? High risk" : "PhishGuard ? Suspicious email";
  const sender = document.createElement("div");
  sender.textContent = senderEmail;
  const list = document.createElement("ul");
  analysis.reasons.forEach((reason) => {
    const li = document.createElement("li");
    li.textContent = reason;
    list.append(li);
  });
  const words = document.createElement("div");
  words.textContent = analysis.topKeywords.join(" ? ");
  const note = document.createElement("p");
  note.textContent =
    "Local message check. Verify the sender independently before following links or sending money.";
  const close = document.createElement("button");
  close.type = "button";
  close.style.cssText =
    "background:#111;color:#fafafa;padding:8px 16px;border:1px solid #404040;border-radius:6px;cursor:pointer";
  close.textContent = "Dismiss";
  close.onclick = removeWarningBanner;
  warningBanner.append(title, sender, list, words, note, close);
  const email = document.querySelector(".a3s.aiL, .ii.gt, [data-message-id], .gs, .adn.ads");
  const target = email?.parentElement || document.querySelector('[role="main"]');
  target?.prepend(warningBanner);
}

function removeWarningBanner() {
  const existing = document.getElementById("phishguard-warning");
  if (existing) {
    existing.remove();
  }
  warningBanner = null;
}

// Observe DOM changes for email navigation
function setupObserver() {
  let lastUrl = location.href;

  const observer = new MutationObserver(() => {
    const currentUrl = location.href;

    // URL changed — user navigated (e.g., opened or closed an email)
    if (currentUrl !== lastUrl) {
      lastUrl = currentUrl;
      lastAnalyzedEmail = null;

      if (isInsideEmailView()) {
        // Navigated INTO an email
        setTimeout(analyzeEmailContent, 600);
        setTimeout(analyzeEmailContent, 1400);
      } else {
        // Navigated BACK to inbox/home — remove any existing banner
        removeWarningBanner();
      }
      return;
    }

    // Same URL but email body appeared (e.g., expanding a thread)
    if (isInsideEmailView()) {
      const emailBody = document.querySelector(".a3s.aiL");
      if (emailBody && !document.getElementById("phishguard-warning")) {
        setTimeout(analyzeEmailContent, 400);
      }
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
}

// Initialize

// Setup observer for navigation
setupObserver();

// Check on hash change (Gmail uses hash-based routing for emails)
window.addEventListener("hashchange", () => {
  lastAnalyzedEmail = null;
  if (isInsideEmailView()) {
    setTimeout(analyzeEmailContent, 500);
    setTimeout(analyzeEmailContent, 1200);
    setTimeout(addScanButton, 800);
  } else {
    removeWarningBanner();
    document.getElementById("phishguard-scan-btn")?.remove();
  }
});

// Initial check — only run if already inside an email (e.g., page refresh on email URL)
if (isInsideEmailView()) {
  setTimeout(analyzeEmailContent, 1000);
}

// ========== SCAN WITH PHISHGUARD BUTTON ==========

function addScanButton() {
  // Only add when inside an email view
  if (!isInsideEmailView()) return;
  // Don't add if already exists
  if (document.getElementById("phishguard-scan-btn")) return;

  // Find the email toolbar (action buttons area)
  const toolbar =
    document.querySelector(".ade") ||
    document.querySelector('[gh="mtb"]') ||
    document.querySelector(".G-atb");

  if (!toolbar) return;

  const scanBtn = document.createElement("button");
  scanBtn.type = "button";
  scanBtn.id = "phishguard-scan-btn";
  scanBtn.style.cssText =
    "background:#1d9bf0;color:#000;border:0;border-radius:6px;padding:8px 12px;margin-left:8px;cursor:pointer;font:600 13px Arial,sans-serif";
  scanBtn.textContent = "Scan with PhishGuard";
  toolbar.appendChild(scanBtn);

  // Add click handler
  scanBtn.addEventListener("click", scanWithPhishGuard);
}

function scanWithPhishGuard() {
  // Extract email data
  const emailData = extractEmailData();

  if (!emailData.body) {
    const button = document.getElementById("phishguard-scan-btn");
    if (button) {
      button.textContent = "Open a message first";
      setTimeout(() => {
        button.textContent = "Scan with PhishGuard";
      }, 3000);
    }
    return;
  }

  // Encode data for URL
  const params = new URLSearchParams({
    sender: emailData.sender,
    subject: emailData.subject,
    body: emailData.body,
    autoScan: "true",
  });

  // Open PhishGuard Email Scanner with data
  const scannerUrl = `http://localhost:3000/email/#${params.toString()}`;
  window.open(scannerUrl, "_blank", "noopener,noreferrer");
}

function extractEmailData() {
  const data = {
    sender: "",
    subject: "",
    body: "",
  };

  // Get sender
  const senderSelectors = ["span[email]", ".gD[email]", ".go[email]", ".g2"];
  for (const selector of senderSelectors) {
    const el = document.querySelector(selector);
    if (el) {
      data.sender = el.getAttribute("email") || el.innerText || "";
      if (data.sender.includes("@")) break;
    }
  }

  // Get subject
  const subjectEl =
    document.querySelector("h2.hP") ||
    document.querySelector("[data-thread-perm-id]") ||
    document.querySelector(".ha h2");
  if (subjectEl) {
    data.subject = subjectEl.innerText || "";
  }

  // Get body
  const bodyEl =
    document.querySelector(".a3s.aiL") ||
    document.querySelector(".ii.gt") ||
    document.querySelector("[data-message-id]");
  if (bodyEl) {
    data.body = bodyEl.innerText || "";
  }

  return data;
}

// Add scan button on load
setTimeout(addScanButton, 2000);
setTimeout(addScanButton, 4000);
