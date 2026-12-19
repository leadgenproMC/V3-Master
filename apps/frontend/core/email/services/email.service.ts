import type {
  EmailProvider,
} from "../providers/email-provider.interface";


import {
  MockEmailProvider,
} from "../providers/mock-email-provider";


import type {
  EmailMessage,
} from "../providers/email-provider.interface";



class EmailService {


  private provider: EmailProvider;



  constructor(
    provider?: EmailProvider
  ) {

    this.provider =
      provider ??
      new MockEmailProvider();

  }




  async sendEmail(
    message: EmailMessage
  ) {


    return this.provider.send(
      message
    );

  }



}



export const emailService =
  new EmailService();