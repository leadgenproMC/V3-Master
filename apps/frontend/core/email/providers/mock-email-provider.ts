import type {
  EmailProvider,
  EmailMessage,
  EmailSendResult,
} from "./email-provider.interface";


export class MockEmailProvider
implements EmailProvider {


  async send(
    message: EmailMessage
  ): Promise<EmailSendResult> {
    if (!message.to.includes("@") || !message.subject.trim() || !message.html) {
      return {
        success: false,
        error: "INVALID_MOCK_EMAIL_MESSAGE",
      };
    }

    return {
      success: true,
      messageId:
        crypto.randomUUID(),
    };

  }


}