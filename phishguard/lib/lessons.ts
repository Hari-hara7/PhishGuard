import { Shield, Mail, Smartphone, Brain, AlertTriangle } from "lucide-react";
export interface UserProgress {
  points: number;
  level: number;
  completedLessons: string[];
  badges: string[];
  streak: number;
}

export interface Lesson {
  id: string;
  title: string;
  description: string;
  category: "phishing" | "malware" | "social" | "mobile" | "general";
  difficulty: "beginner" | "intermediate" | "advanced";
  points: number;
  duration: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;

  content: {
    page1: {
      title: string;
      content: string;
      keyPoints: string[];
    };
    page2: {
      title: string;
      content: string;
      keyPoints: string[];
      quiz?: {
        question: string;
        options: string[];
        correct: number;
      };
    };
  };
}

export const lessons: Lesson[] = [
  {
    id: "phish-basics",
    title: "Phishing Fundamentals",
    description:
      "Learn the basics of identifying phishing attempts and protect yourself from common scams.",
    category: "phishing",
    difficulty: "beginner",
    points: 100,
    duration: "15 min",
    icon: Shield,

    content: {
      page1: {
        title: "What is Phishing?",
        content:
          "Phishing is a cybercrime where attackers impersonate legitimate organizations to steal sensitive information like passwords, credit card numbers, or personal data. These attacks typically come through email, text messages, or fake websites that look authentic.",
        keyPoints: [
          "Phishing attacks target personal and financial information",
          "Attackers impersonate trusted organizations",
          "Common targets include banks, social media, and email providers",
          "Always verify suspicious communications independently",
        ],
      },
      page2: {
        title: "Identifying Phishing Attempts",
        content:
          "Learn to recognize common signs of phishing attempts. Look for urgent language, spelling errors, suspicious links, and requests for sensitive information. Legitimate organizations rarely ask for passwords or personal data via email.",
        keyPoints: [
          "Check sender email addresses carefully",
          "Look for spelling and grammar mistakes",
          "Hover over links to see real destinations",
          "Be suspicious of urgent or threatening language",
        ],
        quiz: {
          question: "Which of these is a common sign of a phishing email?",
          options: [
            "Perfect grammar and spelling",
            "Urgent requests for personal information",
            "Links that match the sender domain",
            "Personalized greeting with your name",
          ],
          correct: 1,
        },
      },
    },
  },
  {
    id: "email-safety",
    title: "Email Security Mastery",
    description: "Advanced techniques for spotting malicious emails and protecting your inbox.",
    category: "phishing",
    difficulty: "intermediate",
    points: 150,
    duration: "20 min",
    icon: Mail,

    content: {
      page1: {
        title: "Email Header Analysis",
        content:
          "Understanding email headers is crucial for identifying spoofed emails. Learn to examine sender information, routing details, and authentication records to verify email authenticity.",
        keyPoints: [
          'Check the "From" field for exact domain matches',
          "Examine routing information for suspicious paths",
          "Look for SPF, DKIM, and DMARC authentication",
          "Be wary of emails from external domains",
        ],
      },
      page2: {
        title: "Advanced Email Threats",
        content:
          "Modern email threats include spear phishing, business email compromise, and sophisticated social engineering. These attacks are highly targeted and use personal information to appear legitimate.",
        keyPoints: [
          "Spear phishing targets specific individuals",
          "BEC attacks impersonate executives or vendors",
          "Attackers research targets on social media",
          "Always verify requests through separate channels",
        ],
        quiz: {
          question: "What is the main characteristic of spear phishing?",
          options: [
            "It uses generic messages sent to many people",
            "It targets specific individuals with personalized content",
            "It only comes through text messages",
            "It always contains malware attachments",
          ],
          correct: 1,
        },
      },
    },
  },
  {
    id: "mobile-security",
    title: "Mobile Security Essentials",
    description: "Protect your smartphone and mobile apps from security threats.",
    category: "mobile",
    difficulty: "beginner",
    points: 125,
    duration: "18 min",
    icon: Smartphone,

    content: {
      page1: {
        title: "Mobile Threat Landscape",
        content:
          "Mobile devices face unique security challenges including malicious apps, SMS phishing, unsecured WiFi, and device theft. Understanding these threats is the first step to protection.",
        keyPoints: [
          "Download apps only from official stores",
          "Keep your operating system updated",
          "Use strong authentication methods",
          "Be cautious on public WiFi networks",
        ],
      },
      page2: {
        title: "Mobile Security Best Practices",
        content:
          "Implement security measures like app permissions review, regular updates, secure messaging, and remote wipe capabilities to protect your mobile device and data.",
        keyPoints: [
          "Review app permissions regularly",
          "Enable automatic security updates",
          "Use encrypted messaging apps",
          "Set up remote wipe for lost devices",
        ],
        quiz: {
          question: "What should you check before downloading a mobile app?",
          options: [
            "Only the app icon design",
            "App permissions and developer reputation",
            "The number of downloads only",
            "The app size",
          ],
          correct: 1,
        },
      },
    },
  },
  {
    id: "social-engineering",
    title: "Social Engineering Defense",
    description: "Understand psychological manipulation tactics used by cybercriminals.",
    category: "social",
    difficulty: "intermediate",
    points: 175,
    duration: "30 min",
    icon: Brain,

    content: {
      page1: {
        title: "Psychology of Social Engineering",
        content:
          "Social engineers exploit human psychology using techniques like authority, urgency, fear, and trust. They manipulate emotions to bypass logical thinking and security procedures.",
        keyPoints: [
          "Attackers use authority figures to intimidate",
          "Urgency creates pressure to act quickly",
          "Fear of consequences overrides caution",
          "Trust is built through familiarity and helpfulness",
        ],
      },
      page2: {
        title: "Defending Against Manipulation",
        content:
          "Develop defensive strategies against social engineering by establishing verification procedures, taking time to think, and maintaining healthy skepticism of unsolicited requests.",
        keyPoints: [
          "Always verify requests through known channels",
          "Take time to think before acting",
          "Question unsolicited offers or requests",
          "Trust your instincts when something feels wrong",
        ],
        quiz: {
          question: "What is the best defense against social engineering?",
          options: [
            "Installing antivirus software",
            "Verification through independent channels",
            "Using strong passwords",
            "Avoiding all phone calls",
          ],
          correct: 1,
        },
      },
    },
  },
  {
    id: "malware-detection",
    title: "Malware Recognition",
    description: "Identify different types of malware and learn prevention strategies.",
    category: "malware",
    difficulty: "advanced",
    points: 250,
    duration: "35 min",
    icon: AlertTriangle,

    content: {
      page1: {
        title: "Types of Malware",
        content:
          "Malware comes in many forms including viruses, trojans, ransomware, spyware, and adware. Each type has different characteristics and methods of infection. Understanding these differences is crucial for effective protection.",
        keyPoints: [
          "Viruses replicate and spread to other files",
          "Trojans disguise themselves as legitimate software",
          "Ransomware encrypts files and demands payment",
          "Spyware secretly monitors user activities",
        ],
      },
      page2: {
        title: "Malware Prevention and Detection",
        content:
          "Effective malware protection requires multiple layers including antivirus software, regular updates, safe browsing habits, and backup strategies. Learn to recognize suspicious behavior and respond appropriately.",
        keyPoints: [
          "Keep antivirus software updated and active",
          "Avoid downloading from untrusted sources",
          "Regular system and data backups",
          "Monitor system performance for unusual activity",
        ],
        quiz: {
          question: "Which type of malware encrypts your files and demands payment?",
          options: ["Virus", "Trojan", "Ransomware", "Spyware"],
          correct: 2,
        },
      },
    },
  },
  {
    id: "password-security",
    title: "Password Security & Management",
    description: "Create strong passwords and learn secure password management practices.",
    category: "general",
    difficulty: "beginner",
    points: 110,
    duration: "16 min",
    icon: Shield,

    content: {
      page1: {
        title: "Password Fundamentals",
        content:
          "Strong passwords are your first line of defense against unauthorized access. Learn the principles of creating secure passwords that are both strong and memorable while avoiding common pitfalls.",
        keyPoints: [
          "Use at least 12 characters with mixed case, numbers, and symbols",
          "Avoid personal information and common words",
          "Use unique passwords for each account",
          "Consider passphrases for better memorability",
        ],
      },
      page2: {
        title: "Password Managers and 2FA",
        content:
          "Password managers help you generate and store unique passwords securely. Two-factor authentication adds an extra layer of security that significantly reduces the risk of account compromise.",
        keyPoints: [
          "Password managers generate and store unique passwords",
          "Enable 2FA wherever possible",
          "Use authenticator apps over SMS when available",
          "Keep backup codes in a secure location",
        ],
        quiz: {
          question: "What is the recommended minimum length for a secure password?",
          options: ["6 characters", "8 characters", "12 characters", "16 characters"],
          correct: 2,
        },
      },
    },
  },
];
