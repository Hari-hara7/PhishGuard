import { Page } from "@/components/ui/page";
import { Gate } from "@/components/layout/Account";
import Conversations from "@/components/chat/Conversations";
export default function Chat() {
  return (
    <Page
      title="Conversations"
      subtitle="Review questions, answer members and resolve discussions."
    >
      <Gate feature="manage conversations" admin>
        <Conversations admin />
      </Gate>
    </Page>
  );
}
