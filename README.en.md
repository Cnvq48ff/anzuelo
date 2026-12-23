<p align="center">
  <a href="https://pilasconeso.pages.dev"><img src="marca/github/lampara.webp" width="100%" alt="A light passes over a fake bank text and the suspicious parts glow: the threat, the request for data and a link with a Cyrillic letter."></a>
</p>

<h1 align="center">Pilas con eso</h1>

<p align="center"><strong>Paste a suspicious message and see which parts look like fraud or extortion.</strong><br>
Free, no account, built for Colombia. The name means “watch out for that”.</p>

<p align="center">
  <a href="https://pilasconeso.pages.dev"><strong>Open the site: pilasconeso.pages.dev</strong></a><br>
  <a href="docs/console.en.md">Command-line tool for analysts</a> · <a href="README.md">Español</a>
</p>

## What it does

The first “o” in `bancоlombia.com.co` is Cyrillic. It looks like the bank's address and leads somewhere else. The site checks
every letter against Unicode's confusables table, and also looks for punycode, near-identical domains, shorteners,
threats, sextortion, fake relatives in trouble, advance-fee loans and bank impersonation.

- **Rules run in the browser.** The message stays on the device unless the person asks for an AI opinion, after seeing the exact text to be sent.
- **The AI can raise the risk but never lower it**, because a message may carry hidden instructions for the model (OWASP LLM01).
- **Emails, phone numbers, IDs and card numbers are masked** before reaching the model, and the server never stores or logs the text.
- **It never says “this is safe”.** When nothing is found, it says no signs were found.

In my own experiment, an email with invisible text fooled a local model **5 out of 5 times** when pasted in unprotected. With this
project's safeguards the final verdict stayed “malicious” in all 10 runs. [See the experiment](experimentos/resultados-inyeccion.md) (Spanish).

**Attachments:** PDF, Word, `.eml`, HTML, text and exported WhatsApp chats are read in the browser and never uploaded. Screenshots are transcribed by an AI model,
only after the person sees the image, can black out parts and ticks a consent box. APK and other programs are flagged, never opened.

## Two tools, one project

| | Pilas con eso | Anzuelo |
|---|---|---|
| For | Anyone | Analysts |
| Runs in | Browser | Console, Python 3.10+, no dependencies |
| Input | Messages and links | `.eml` emails and SMS |
| Output | What to do and what was flagged | Report with hash, IOCs and MITRE ATT&CK techniques |

## Limits

Rules were tuned with invented messages and have not been measured against real cases yet. The site does not open links or
check reputation lists. It helps people decide; it is not a forensic opinion.

## Author

Cristian Vaca, Bogotá · [Portfolio](https://vacadfir.dpdns.org) · [LinkedIn](https://www.linkedin.com/in/cristian-vaca-quiroga-44b29a3a4)

Built with help from Claude Code. [MIT](LICENSE) license. Independent project, not affiliated with the organizations named in the examples.
