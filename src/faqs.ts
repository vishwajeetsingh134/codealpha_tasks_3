export type FAQ = {
  id: number;
  category: string;
  question: string;
  answer: string;
  // Optional alternative phrasings to boost matching recall.
  aliases?: string[];
};

// Knowledge base for a fictional online store "Aurora Shop".
export const FAQS: FAQ[] = [
  {
    id: 1,
    category: "Shipping",
    question: "How long does shipping take?",
    aliases: [
      "delivery time",
      "when will my order arrive",
      "shipping duration",
      "how many days for delivery",
    ],
    answer:
      "Standard shipping takes 3–5 business days within the country and 7–14 business days internationally. Express shipping options are available at checkout for delivery in 1–2 business days.",
  },
  {
    id: 2,
    category: "Shipping",
    question: "Do you ship internationally?",
    aliases: ["worldwide shipping", "ship to my country", "overseas delivery"],
    answer:
      "Yes! We ship to over 90 countries worldwide. International shipping rates and estimated delivery times are calculated at checkout based on your destination.",
  },
  {
    id: 3,
    category: "Shipping",
    question: "How can I track my order?",
    aliases: ["order tracking", "where is my package", "track shipment"],
    answer:
      "Once your order ships, you'll receive a tracking number by email. You can also find it in your account under 'My Orders' and follow your package in real time.",
  },
  {
    id: 4,
    category: "Returns",
    question: "What is your return policy?",
    aliases: ["can I return", "return items", "refund policy"],
    answer:
      "You can return most items within 30 days of delivery for a full refund. Items must be unused and in original packaging. Some categories (like personalized items) are final sale.",
  },
  {
    id: 5,
    category: "Returns",
    question: "How do I request a refund?",
    aliases: ["get my money back", "cancel and refund", "refund request"],
    answer:
      "To request a refund, go to 'My Orders', select the item, and click 'Request Refund'. Once we receive the returned item, refunds are processed within 5–7 business days to your original payment method.",
  },
  {
    id: 6,
    category: "Returns",
    question: "Can I exchange an item for a different size or color?",
    aliases: ["swap item", "change size", "different color"],
    answer:
      "Yes. Start an exchange from 'My Orders' within 30 days of delivery. We'll send the replacement as soon as the original item ships back to our warehouse.",
  },
  {
    id: 7,
    category: "Payment",
    question: "What payment methods do you accept?",
    aliases: [
      "how can I pay",
      "credit card accepted",
      "paypal",
      "apple pay",
      "google pay",
    ],
    answer:
      "We accept Visa, Mastercard, American Express, PayPal, Apple Pay, Google Pay, and gift cards. Cryptocurrency payments are supported for orders above $50.",
  },
  {
    id: 8,
    category: "Payment",
    question: "Is my payment information secure?",
    aliases: ["secure checkout", "data safety", "is it safe to buy"],
    answer:
      "Absolutely. All transactions are processed over encrypted HTTPS connections and secured by PCI-DSS compliant providers. We never store your full credit card number on our servers.",
  },
  {
    id: 9,
    category: "Account",
    question: "How do I create an account?",
    aliases: ["sign up", "register", "make an account"],
    answer:
      "Click 'Sign Up' at the top-right of any page, enter your email and a password, and verify your email address. You can also register with Google or Apple in one click.",
  },
  {
    id: 10,
    category: "Account",
    question: "I forgot my password. How do I reset it?",
    aliases: ["reset password", "lost password", "can't log in", "password help"],
    answer:
      "Click 'Forgot Password' on the login page and enter your email. We'll send you a secure link to create a new password. The link is valid for 30 minutes.",
  },
  {
    id: 11,
    category: "Account",
    question: "How do I delete my account?",
    aliases: ["remove my account", "close account", "delete profile"],
    answer:
      "Go to Settings → Privacy → 'Delete Account'. This permanently removes your personal data within 30 days, as required by our privacy policy.",
  },
  {
    id: 12,
    category: "Orders",
    question: "Can I cancel or modify my order?",
    aliases: [
      "change my order",
      "cancel my purchase",
      "edit order",
      "cancel order",
    ],
    answer:
      "You can cancel or modify an order within 1 hour of placing it from 'My Orders'. After that, the order enters fulfillment and can only be returned once received.",
  },
  {
    id: 13,
    category: "Orders",
    question: "Do you offer discounts or promo codes?",
    aliases: [
      "promo code",
      "coupon",
      "discount available",
      "sales",
      "voucher",
    ],
    answer:
      "Yes! Sign up for our newsletter to receive a 10% welcome code. We also run seasonal sales and offer student and military discounts of 15% year-round.",
  },
  {
    id: 14,
    category: "Products",
    question: "Are your products covered by a warranty?",
    aliases: ["warranty period", "guarantee", "product defect"],
    answer:
      "Most electronics come with a 1-year manufacturer warranty. Extended 2-year and 3-year plans are available at checkout for eligible items.",
  },
  {
    id: 15,
    category: "Support",
    question: "How do I contact customer support?",
    aliases: [
      "talk to a human",
      "customer service",
      "help center",
      "contact us",
      "phone number",
    ],
    answer:
      "You can reach our support team via live chat 24/7, email at support@aurorashop.com, or by phone at 1-800-AURORA between 8am and 8pm local time.",
  },
  {
    id: 16,
    category: "Support",
    question: "What are your business hours?",
    aliases: ["opening hours", "when are you open", "office hours"],
    answer:
      "Our online store is open 24/7. Phone support is available Monday–Friday, 8am–8pm and weekends 10am–6pm. Live chat is available around the clock.",
  },
];

export const SUGGESTED_QUESTIONS = [
  "How long does shipping take?",
  "What's your return policy?",
  "Do you accept PayPal?",
  "I forgot my password",
  "Do you have any discounts?",
];
