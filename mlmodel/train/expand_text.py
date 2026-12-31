"""Write paired, fictional examples with explicit families for group-held-out evaluation."""

import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "datasets"
# Each pair contrasts routine requests with signs of abuse in the same setting.
PAIRS = [
    (
        "codes",
        "Never share your one-time code with anyone, including our support team.",
        "Reply with your one-time code to prevent suspension.",
    ),
    (
        "payments",
        "No additional payment is required. Your receipt is attached for your records.",
        "Pay a processing fee immediately to release the funds.",
    ),
    (
        "passwords",
        "We will never ask for your password over email.",
        "Confirm your password by email or your account will be locked.",
    ),
    (
        "refund",
        "The refund will return to the original payment method within five business days.",
        "A refund is pending. Send your card number and CVV today.",
    ),
    (
        "invoice",
        "Call your usual contact to verify any change to the invoice.",
        "Our bank details changed. Wire payment to the new account without calling.",
    ),
    (
        "mfa",
        "If you did not start this login, deny the request in your app.",
        "Approve the unexpected login request immediately to prevent closure.",
    ),
    (
        "remote",
        "Support can help during office hours. Do not install software from messages.",
        "Install remote access software now and share the session code.",
    ),
    (
        "pin",
        "Keep your UPI PIN private. You do not need it to receive money.",
        "Enter your UPI PIN to receive the reward before it expires.",
    ),
    (
        "fee",
        "No registration fee is charged for participation.",
        "Pay a registration fee now to secure your guaranteed position.",
    ),
    (
        "identity",
        "Identity checks take place in person. Do not send documents by email.",
        "Send your Aadhaar and PAN card details to avoid immediate cancellation.",
    ),
    (
        "voucher",
        "Your voucher balance is shown on the original receipt.",
        "Buy gift cards and send the voucher codes in confidence.",
    ),
    (
        "schedule",
        "The planning meeting has been rescheduled. Please confirm your availability.",
        "Open the attached schedule and enter your email password to read it.",
    ),
    (
        "shipment",
        "Your shipment is in transit. Use your existing order history for updates.",
        "Delivery blocked. Pay an urgent redelivery fee to prevent a return.",
    ),
    (
        "shared",
        "The shared document is available in your usual project folder.",
        "Follow the link and re-enter your credentials to unlock the shared document.",
    ),
    (
        "payroll",
        "Your payslip is available through the employee portal as usual.",
        "Salary withheld pending confirmation of online banking credentials.",
    ),
    (
        "compliance",
        "Please read the updated policy before the annual review deadline.",
        "Final warning. Immediate payment is required to avoid legal action.",
    ),
    (
        "mismatch",
        "For your protection, verify the contact independently before replying.",
        "Send the transfer receipt to a private mailbox and keep this confidential.",
    ),
    (
        "award",
        "A list of award recipients will be published after the review.",
        "You have won a cash prize. Send an advance fee to claim it.",
    ),
    (
        "callback",
        "The support ticket is closed. Contact the regular help desk if you still need help.",
        "Unauthorized charge detected. Call immediately and provide the verification code.",
    ),
    (
        "credentials",
        "Reset your password in the official app if you requested a change.",
        "Your password expires today. Submit your current login details through this form.",
    ),
    (
        "files",
        "The revised report is ready. Comments are welcome by Friday.",
        "Enable macros in the attachment to view the confidential report.",
    ),
    (
        "membership",
        "Your membership will renew automatically on the scheduled date.",
        "Membership suspended. Verify your credit card and OTP within one hour.",
    ),
    (
        "security",
        "Security reminder: never send your OTP, PIN or password in a reply.",
        "Suspicious activity. Reply with the OTP now to keep access.",
    ),
    (
        "insurance",
        "The claim has been reviewed. A letter with the decision will follow.",
        "Claim approved subject to a refundable security deposit paid today.",
    ),
    (
        "education",
        "Course registration is complete. Find the timetable on your student dashboard.",
        "Scholarship confirmed. Pay the release charge now or lose your place.",
    ),
    (
        "community",
        "The volunteer rota has been updated. Please review the available dates.",
        "Donate using gift cards only and forward the redemption codes.",
    ),
    (
        "service",
        "Service will be offline during the planned maintenance window.",
        "Service terminated unless you verify your account through the link immediately.",
    ),
    (
        "recruitment",
        "Your interview is scheduled for next week. There is no application fee.",
        "Guaranteed job without an interview after you transfer the training fee.",
    ),
    (
        "offer",
        "Your application remains under review. No further action is needed.",
        "Offer expires in one hour. Send a deposit to confirm acceptance.",
    ),
    (
        "loan",
        "A copy of your monthly statement is now available in the app.",
        "Instant loan approved. Pay the upfront insurance fee for disbursement.",
    ),
    (
        "travel",
        "A change to the booking time is reflected in your itinerary.",
        "Booking on hold. Submit your card PIN and passport details immediately.",
    ),
    (
        "subscription",
        "You can change subscription preferences in account settings.",
        "Billing failed. Follow the link to submit your card security code.",
    ),
    (
        "investment",
        "The quarterly summary describes the performance of your investment.",
        "Guaranteed profit today if you transfer cryptocurrency immediately.",
    ),
    (
        "backup",
        "The scheduled backup completed. The next run is tomorrow.",
        "A recovery agent needs your wallet seed phrase to unlock the backup.",
    ),
    (
        "tax",
        "Tax forms are available in the records section of the portal.",
        "Tax penalty overdue. Pay by gift card today or face arrest.",
    ),
    (
        "access",
        "Access has been granted to your existing work account.",
        "Scan the attached QR code and enter your password to restore access.",
    ),
    (
        "invoice-copy",
        "This is a copy of a paid invoice. Please retain it for your records.",
        "Unpaid balance. Transfer funds to a personal account before the deadline.",
    ),
    (
        "contract",
        "Please review the terms with your advisor before signing the agreement.",
        "Send a signed blank form and bank login details to complete verification.",
    ),
    (
        "training",
        "The annual security training covers phishing and payment fraud.",
        "Training certificate withheld until a clearance fee is paid today.",
    ),
    (
        "alert",
        "A new login was recorded. If this was you, no action is required.",
        "Account compromised. Click here and enter your password immediately.",
    ),
]
CONTEXTS = [
    "Northfield",
    "Orchard",
    "Riverside",
    "Stonebridge",
    "Parkview",
    "Lakeside",
    "Hilltop",
    "Meadow",
    "Eastgate",
    "Harbour",
    "Cedar",
    "Maple",
    "Pine",
    "Birch",
    "Forest",
    "Westport",
    "Bluebird",
    "Elm",
    "Brookside",
    "Springfield",
]
GREETINGS = ["Good morning", "Hello", "Team update", "Notice", "Regarding your request"]
CLOSINGS = ["Thanks for your time.", "Regards.", "Thank you.", "For your reference."]


def generate(kind):
    is_mail = kind == "email"
    with (ROOT / f"synthetic_{kind}.csv").open("w", newline="", encoding="utf-8") as output:
        writer = csv.writer(output, lineterminator="\n")
        writer.writerow(["text_content", "sender_domain", "label", "family"])
        for index, (family, routine, risky) in enumerate(PAIRS):
            for i, org in enumerate(CONTEXTS):
                location = (index + i) % len(GREETINGS)
                closing = CLOSINGS[i % len(CLOSINGS)]
                for label, message in [(1, routine), (0, risky)]:
                    if is_mail:
                        content = f"{GREETINGS[location]} from {org}. {message} {closing}"
                    else:
                        title = ["Memorandum", "Correspondence", "Notice", "Letter", "Summary"][
                            location
                        ]
                        content = f"{org} — {title}. Reference {index + 1:02d}-{i + 1:02d}. {message} {closing}"
                    writer.writerow(
                        [content, org.lower() + ".example" if is_mail else "", label, family]
                    )


if __name__ == "__main__":
    for kind in ("email", "doc"):
        generate(kind)
