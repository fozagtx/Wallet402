# Pennyread: research

Why we're building Pennyread, in one document.

**One-line summary:** AI answers are taking readers away from independent writers. Pennyread lets those writers charge AI agents a few cents every time an agent reads a post, paid in USDC on Solana, with no code and no deal-making.

**Contents:** [The problem](#the-problem) · [Who it's for](#who-its-for) · [How painful it is](#how-painful-it-is) · [The solution](#the-solution-pennyread) · [Competition and risks](#competition-and-risks) · [Ideas we dropped](#ideas-we-dropped)

## The problem

People used to find a guide on Google, click it, and read it on the writer's site. That click is how the writer got paid: ads, sponsors, newsletter sign-ups and paid subscriptions all start with a visit.

Now Google's AI Overviews, ChatGPT, Perplexity and other AI tools read the writer's post and give the reader the answer directly. The reader gets what they needed and never clicks through.

So two things happen at once:

- **Writers lose traffic.** Fewer clicks means less ad money, fewer sponsors and fewer subscribers.
- **Writers earn nothing from AI reading their work.** The AI company benefits from the post. The writer gets nothing back.

Big publishers can push back. They sign licensing deals with AI companies, or use tools from Cloudflare and AWS that charge AI bots for access. Independent writers can't do either. They have no lawyers, no deal-making power, and usually no control over the servers their blog runs on.

**In short:** AI is now one of the biggest readers of independent writing, and it doesn't pay.

---

## Who it's for

### Main user: the independent writer

Someone who publishes useful, in-depth posts on their own, for example:

- A developer who writes technical tutorials on their blog
- A designer or marketer who writes teardowns and how-to guides
- A newsletter writer on Substack, Ghost or Beehiiv
- A small team that runs a docs site or knowledge base

What they have in common:

- **Their content is how-to and explanatory.** That's exactly the kind AI answers summarize best, and the kind losing the most traffic (see [How painful it is](#how-painful-it-is)).
- **They're too small for licensing deals.** No AI company will negotiate with one person.
- **They're not on enterprise infrastructure.** They can't switch on Cloudflare's or AWS's bot-charging tools.
- **They're not crypto people.** They need to sign in with email and never see a seed phrase.

### Who pays

- **AI agents and crawlers.** They pay a few cents per post read, automatically, over x402.
- **People.** They read the free start of a post and can pay once to unlock the rest.

### Who it’s not for (yet)

- Big news publishers. They already have licensing deals and enterprise tools.
- Writers whose content is mostly short news or opinion. AI summaries hurt them less, and per-read prices are harder to justify.

---

## How painful it is

The traffic loss is measured, not guessed. Studies disagree on the exact size, but they all point the same way, and how-to content is hit hardest.

### Clicks drop when an AI summary appears

| Source | What they found |
|---|---|
| Pew Research | People clicked a link 8% of the time when an AI summary appeared, versus 15% when it didn't. Roughly half the clicks. |
| Ahrefs | AI Overviews cut clicks by about 34.5%. |
| Authoritas (UK) | Almost 50% fewer clicks per query when an AI Overview appears. Google says this study is flawed. |
| Digital Content Next | Across 19 publishers, Google referrals fell by a median of about 10% a year, and up to 25% in some cases tied to AI Overviews. |

### How-to content is hit the hardest

- **AOP (UK publishers):** guide and how-to content saw referral drops of more than 20%, the worst of any category.
- **Chegg:** lost 49% of its non-subscriber traffic in one year (January 2024 to January 2025). It blamed AI Overviews answering study questions.

### Big publishers got tools; independent writers didn't

- **Cloudflare pay per crawl (July 2025):** charges AI bots per page with an HTTP 402 response. Only for Cloudflare customers, and still in beta.
- **AWS CloudFront (June 2026):** sites behind CloudFront can charge AI bots per request in USDC on Solana.
- **TollBit:** licensing for 6,000+ publishers. A competitor claims only about 20% of them actually earn money; treat that number with caution.

None of these is something a solo writer on Substack or a personal blog can switch on.

### What this means for us

The pain is real and growing, and it's sharpest for the people we're building for. What we haven't proven yet is that **those writers will act on it** by gating posts. That's the next thing to test (see [Competition and risks](#competition-and-risks)).

### Sources

- [CJR: AI Overviews and click-throughs](https://cjr.org/analysis/traffic-apocalypse-google-ai-overviews-killing-click-throughs-news-sites.php)
- [Press Gazette: Authoritas report](https://pressgazette.co.uk/media-audience-and-business-data/google-ai-overviews-publishers-report-clickthroughs-authoritas-report/)
- [Digiday: 25% referral drop](https://digiday.com/media/google-ai-overviews-linked-to-25-drop-in-publisher-referral-traffic-new-data-shows)
- [eMarketer: up to 25% decrease](https://www.emarketer.com/content/google-ai-overviews-decrease-referral-traffic-much-25)
- [Cloudflare: introducing pay per crawl](https://blog.cloudflare.com/introducing-pay-per-crawl/)
- [Solana Compass: AWS CloudFront charges AI bots in USDC on Solana](https://solanacompass.com/news/aws-cloudfront-publishers-can-now-charge-ai-bots-per-request-in-usdc-on-solana)
- [TollBit docs](https://tollbit.com/docs/)
- [xpay vs TollBit (competitor page, biased)](https://www.xpay.sh/publishers/compare/xpay-vs-tollbit/)

---

## The solution: Pennyread

**Get paid when AI reads your work.**

### How it works

1. **Paste your site.** The writer signs in with email and pastes their blog or newsletter link.
2. **Pick posts and a price.** Pennyread finds their posts. They tick the ones worth paying for and set a price per read, like $0.05.
3. **Each post gets a paywall.**
   - The opening paragraphs stay free, so people and search engines can still find the post.
   - The full post is behind the paywall.
4. **AI agents pay per read.** An agent asks for the post, gets told the price (HTTP 402), pays in USDC, and gets the full text.
5. **People can pay too.** A reader unlocks the rest of the post with one small payment.
6. **The writer watches it add up.** Every paid read shows up on their dashboard as it happens.

Nothing is rewritten or generated. Buyers get the writer's post exactly as published.

### Why it needs crypto

Remove the blockchain and the main use stops working:

- An AI agent can't fill in a card form for every page it reads.
- Card fees make a $0.05 payment impossible.
- **x402** lets an agent pay a few cents per request automatically, with no account and no sign-up, in USDC on Solana.

The people side could work with a card. The agent side can't.

### The tools and their jobs

| Tool | Job |
|---|---|
| **Firecrawl** | Finds the writer's posts and imports each one |
| **Pollar** | Email sign-in, creates the writer's payout wallet, handles payments from people |
| **x402 + Solana** | Lets AI agents pay per read in USDC, and settles every payment |
| **Supabase** | Stores posts and payments, and updates the dashboard live |

### How agents find posts

Every gated post is listed in `/llms.txt` and `/api/catalog`, the places AI agents look for content and prices.

### The 90-second demo

1. Sign in with email and paste a real blog.
2. Pennyread imports 12 posts; set $0.05 per read.
3. Run the demo AI agent: it asks for a post, gets a 402, pays, and gets the full text.
4. The dashboard ticks up live, with the transaction on Solana Explorer.

---

## Competition and risks

### Who else is here

| Who | What they do | Why it doesn't cover our user |
|---|---|---|
| Cloudflare pay per crawl | Charges AI bots per page | Only for sites on Cloudflare; still in beta |
| AWS CloudFront | Charges AI bots in USDC on Solana | Only for sites on AWS; needs an engineer |
| TollBit | Licensing deals for publishers | Built for publishers; most of its members reportedly earn little |
| xpay | x402 payments for publishers | Closest to us; aimed at mid-size publishers |
| Substack / Medium paywalls | Paid subscriptions for people | Doesn't charge AI, and is monthly, not per read |

**Our angle:** the only one built for a solo writer, with no code and no infrastructure, that charges both AI agents and people per read.

### Risks, said plainly

1. **Few AI agents pay today.** One analysis says only OpenAI's crawlers pay over x402 so far. Early earnings per writer will be small.
   *What we do:* also sell to people per read, and list every post where agents look, so we're ready as more agents pay.
2. **Gating only protects what's gated.** If the full post is still free on the writer's own site, AI can read it there.
   *What we do:* tell writers to gate their deepest posts, and keep only the teaser public on their own site.
3. **We haven't talked to writers yet.** The pain is measured, but we don't know if writers will actually switch this on.
   *What we do:* message 10 independent how-to writers this week (see below).
4. **Big platforms could add this.** Substack or Ghost could build per-read AI charging.
   *What we do:* move fast, and work across every platform instead of one.
5. **It's devnet only right now.** Payments use test USDC.

### What we need to learn next

Ask 10 independent writers who publish how-to content:

- "Has AI cut your traffic?"
- "Would you gate your deepest posts so AI agents pay a few cents per read?"
- "What price per read feels right?"

If at least 3 say yes and would try it, we keep going.

---

## Ideas we dropped

We tried three versions before landing on Pennyread. Here's why each one lost.

### 1. Voice invoices for freelancers

Speak an invoice, paste two links, get paid in USDC.

**Why we dropped it:** freelancers already have invoicing tools that work. Crypto didn't make it meaningfully better, and voice added steps instead of saving them.

### 2. AI-written digital products

Say what you're good at, link your past work, and an AI writes a guide you can sell.

**Why we dropped it:** our honest review scored it 43 out of 110.
- It could only use public web pages, so buyers were paying for a summary of free content.
- Nothing checked that the linked pages belonged to the seller.
- AI agents don't buy $19 guides; they pay cents per answer.

### 3. Ideas we considered and ranked lower

| Idea | Why it lost to Pennyread |
|---|---|
| Expert answers for AI agents (your know-how, paid per answer) | No proof that agents pay for niche expert answers, and both sides start empty |
| Spending limits for AI agents that hold money | Real problem, but Stripe/Privy and Coinbase are already building it, and Pollar has it built in |

### What carried over

Most of the code carried over: sign-in, payments, the on-chain payment check, x402, Firecrawl reading and the live dashboard. Pennyread reuses about 70% of what we'd already built.
