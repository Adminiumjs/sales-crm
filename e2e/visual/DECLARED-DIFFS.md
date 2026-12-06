# Declared visual differences (the quote page)

Every change to a committed baseline under `__screenshots__/linux/` is named here, with the commit that made it and
why. A diff that is not named here is a regression.

## A0 (plan 84 phase 2.5)

The baselines: 37 states, 67 shots, made in `mcr.microsoft.com/playwright:v1.62.1-noble` (the PC's offload runner).
Axe (WCAG 2.2 AA, `color-contrast` and `target-size` on) found nothing; `ALLOWED` is empty.

## A1 (plan 84 phase 2.5): tokens, O1, the kit's accept, the frame

Every baseline was remade once the frame landed (the header moved out of the screen's main), so each change below is
in every shot it touches. The one-for-one token move (35 sizes, 24 weights, 9 corners in `customer.css` onto
`customer-tokens.css`) moved no pixel by itself.

1. **Control edges (comp map O1):** a button's and a field's edge is `--border-control` (#84848f light, #8b8b96 dark),
   3:1 on every ground, where it was `--border-strong` (1.1–1.5:1). Decline, Back, the name field, the cancel form.
2. **Dark borders** are the colours the translucent ones drew on a card (#242429, #333337): a hair's change on
   grounds other than the card. **Words on the danger fill** in dark are near-black (white on #ff6b6b was under 3:1).
3. **The accept press is the kit's contract button**: its words are the kit's ("Accept and pay" / "Angebot
   zahlungspflichtig annehmen", never the amount), its face the app's, its colours the accent in force; while it sends
   it keeps its words and shows a spinner (the old "Sending…" words are gone from it). At a phone's width the accept
   step's two buttons each take the row, as the law's words are long in some languages.
4. **The frame:** the header (a slot: the business's name as its legal texts name it, else the install's name, its
   line, the language host) sits above the screen's main; the seller (name and address) under it, outside every slot
   (W6); a footer (a slot: contact, © line) and the legal band at the foot of the column. A business that has written
   nothing draws the header alone, as before (`bare`).
5. **The accept step** gains "Before you accept, read" (the terms and privacy written, and the withdrawal information
   while the consumer parts show), "How your contract is made" (folded), and while the consumer parts show the legal
   guarantee (folded) and, for a quote made to spec, the no-withdrawal line.
6. **Headings** read `--font-heading` (the app's own face, so nothing moved in its own look).

## New states

The legal pages (legal notice, privacy, terms, withdrawal with the model form, one not written), "Cancel a contract"
(form, errors, check, done), not found, the gate (closed, invited), the language menu, Editorial and Ledger (open,
accept, pay, withdrawal), an owner's held accent, a preview tab ("Preview: not live"), Fernlight worn (open, accept,
pay, withdrawal), the consumer parts on (open, accept, made to spec), the contract steps open. Axe found nothing in any
state; `ALLOWED` is still empty. Every state also runs the skin kit's `contractButtonProblems` and
`rulesScreenProblems` on the drawn page, and a mutation test proves they refuse a press moved into a slot or carrying a
skin's class.
