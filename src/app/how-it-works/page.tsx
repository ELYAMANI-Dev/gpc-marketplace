export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="text-center mb-16">
        <h1 className="text-3xl font-bold text-foreground sm:text-4xl">How It Works</h1>
        <p className="mt-4 text-lg text-muted">
          A safe and simple process to buy or sell Google Play Console accounts
        </p>
      </div>

      {/* For Buyers */}
      <div className="mb-16">
        <h2 className="mb-8 text-center text-2xl font-bold text-foreground">For Buyers</h2>
        <div className="space-y-6">
          {[
            {
              step: "1",
              title: "Browse & Compare",
              desc: "Explore our verified listings. Each account shows detailed information including app count, downloads, revenue, account age, integrations, and policy history.",
            },
            {
              step: "2",
              title: "Add to Cart & Checkout",
              desc: "Select the accounts you want and proceed to checkout. Your payment is held in escrow — the seller never gets paid until you confirm the transfer.",
            },
            {
              step: "3",
              title: "Account Transfer",
              desc: "Our team guides both parties through the transfer process. You'll receive full access credentials and we verify everything works before releasing payment.",
            },
            {
              step: "4",
              title: "Enjoy Your Account",
              desc: "Once transfer is verified, you have full ownership. Our 48-hour guarantee covers any issues discovered post-transfer.",
            },
          ].map((item) => (
            <div key={item.step} className="flex gap-4 rounded-xl border border-border bg-card p-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-bold text-white">
                {item.step}
              </div>
              <div>
                <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                <p className="mt-1 text-sm text-muted">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* For Sellers */}
      <div className="mb-16">
        <h2 className="mb-8 text-center text-2xl font-bold text-foreground">For Sellers</h2>
        <div className="space-y-6">
          {[
            {
              step: "1",
              title: "Create Your Listing",
              desc: "Register as a seller and fill in your account details. Include all relevant information — the more detail you provide, the faster your account sells.",
            },
            {
              step: "2",
              title: "Get Verified",
              desc: "Our team reviews your listing and verifies account ownership. Verified accounts get more visibility and buyer trust.",
            },
            {
              step: "3",
              title: "Receive Offers",
              desc: "Buyers browse and purchase your listing. You'll be notified when someone buys your account.",
            },
            {
              step: "4",
              title: "Transfer & Get Paid",
              desc: "Complete the transfer with our guided process. Once the buyer confirms receipt, escrow funds are released to your account.",
            },
          ].map((item) => (
            <div key={item.step} className="flex gap-4 rounded-xl border border-border bg-card p-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-sm font-bold text-white">
                {item.step}
              </div>
              <div>
                <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                <p className="mt-1 text-sm text-muted">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* FAQ */}
      <div>
        <h2 className="mb-8 text-center text-2xl font-bold text-foreground">
          Frequently Asked Questions
        </h2>
        <div className="space-y-4">
          {[
            {
              q: "Is it safe to buy a Google Play Console account?",
              a: "Yes. All transactions go through our escrow system. Funds are only released to the seller after you confirm successful transfer and access.",
            },
            {
              q: "How long does the transfer take?",
              a: "Most transfers complete within 1-2 hours. Our team assists both parties throughout the process.",
            },
            {
              q: "What if the account doesn't match the description?",
              a: "Our 48-hour guarantee covers any discrepancies. If the account doesn't match the listing, you receive a full refund.",
            },
            {
              q: "What payment methods are accepted?",
              a: "We accept credit/debit cards, cryptocurrency, and bank transfers through our secure payment system.",
            },
          ].map((item) => (
            <div key={item.q} className="rounded-xl border border-border bg-card p-5">
              <h3 className="text-sm font-semibold text-foreground">{item.q}</h3>
              <p className="mt-2 text-sm text-muted">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
