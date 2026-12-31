import { Page } from "@/components/ui/page";
import { Gate } from "@/components/layout/Account";
import Conversations from "@/components/chat/Conversations";
export default function Chat() {
  return (
    <Page
      title="Community support"
      subtitle="Ask questions and read answers from other members and the PhishGuard team."
    >
      <Gate feature="join the discussion">
        <Conversations />
      </Gate>
    </Page>
  );
}
