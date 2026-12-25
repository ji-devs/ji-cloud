// The questions of the pricing page and their answers (elements/src/entry/home/pricing/faq.ts).
//
// Consumers: pricing-faq. Cases: pricing.test.tsx.

export interface FaqItem {
  readonly question: string;
  /** Paragraphs, with **bold** parts. */
  readonly answer: readonly string[];
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: "What happens when the free trial for a subscription expires?",
    answer: [
      "When the subscription’s trial period expires, your paid subscription will begin immediately. You will get a reminder by email 24 hours before your free trial is due to expire (Individual monthly & annual subscriptions). If you wish to cancel at any time during your trial period, go to **Account** in the top-right menu then, scroll down to **My current plan**, click on the pink **Manage my plan** button and then you will have an option to **Cancel plan** which will cancel your plan at the end of the free trial and you will not be charged.",
      "For School subscriptions, if you didn’t enter payment details at the start of your free trial, you will be contacted towards the end of the 14-day period with payment options in order to confirm the (annual) subscription.",
    ],
  },
  {
    question: "Can I cancel my paid subscription anytime?",
    answer: [
      "After the free trial period has ended, you can downgrade to our free plan at any time and no further payments will be taken. To do this go to **Account** in the top-right menu, scroll down to **My current plan**, and click on the pink **Manage my plan** button and then you will have an option to **Cancel plan**. You will still have full access to your subscription until the end of the billing period.",
      "Instead of canceling, you can click the **Pause subscription** button if you have a monthly plan. This will pause all payments until you click the **Unpause subscription** button. While your plan is paused, you will not have access to premium content or tools.",
    ],
  },
  {
    question: "When will payments be taken?",
    answer: [
      "The first payment is taken at the end of your free trial period and then recurring payments on the same day each month thereafter (monthly subscriptions). You will get a reminder by email 24 hours before your monthly renewal. For annual subscriptions you will be charged once for the year after your trial period has finished. You will get a reminder 30 days before your annual renewal.",
    ],
  },
  {
    question: "How can I change my payment card details?",
    answer: [
      "If a payment has already been made, we cannot refund and recharge this payment. However, if you would like to change payment methods for any upcoming charges, go to **Account** in the top-right account menu, scroll down to **My current plan** and then click the pink **Manage my plan** button. There you can change your payment method.",
    ],
  },
  {
    question: "Can I switch subscriptions later on?",
    answer: [
      "Yes, you can upgrade your plan from a monthly to an annual plan. You can also upgrade from Basic to Pro in an individual account or increase the number of teachers in a school account. But, to downgrade, you need to contact us by emailing info@jigzi.org.",
      "To make changes to your plan, go to **Account** in the top-right account menu, scroll down to **My current plan** and select one of the options available there.",
    ],
  },
  {
    question: "If I cancel, can I resume a subscription later?",
    answer: [
      "Yes, your JIGs, playlists, & resources will remain in our cloud system and you’ll still be able to use all of the features included in your FREE account. When you decide to return and renew a paid subscription, you will regain full access to premium content and tools provided in the paid plan.",
      "We recommend that instead of canceling, you click the **Pause subscription** if you have a monthly subscription. Then you can **Unpause subscription** later to resume.",
    ],
  },
  {
    question: "What happens to my JIGs, playlists, resources, and courses if I downgrade to a FREE account?",
    answer: [
      "Anything you have created and published will continue to work as before. You will still be able to edit, play, and share your creations, however, you will no longer be able to create playlists, resources, or courses, and if you have already created 3 JIGs you will not be able to create new ones.",
    ],
  },
];
