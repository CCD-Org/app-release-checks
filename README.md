# app-release-checks

Aplikacja **Atlassian Forge** zespolu **FRG**, budowana i wydawana przez platforme CI/CD.

**Release checks** - strona w pasku bocznym projektu Jira (jak *Components* / *Development*): lista zadan **Release**
(w projekcie organizacji RM - Epikow wydania) i kontrole testow z **QMetry** jako znaczniki:
zielony `100 %`, czerwony gdy sa wyniki *Fail*, niebieski - w trakcie, szary `No Test Plan`.

- cykle QMetry przypisane do wydania konwencja platformy: nazwa konczy sie `(KLUCZ-RELEASE)`, rodzaj kontroli z poczatku nazwy
  (`BPxx` Regression, `E2E` UAT, `Functional`, `Automated`, `Compatibility`, `Performance`, `Security`) - `src/lib/checks.js`
- klucz QMetry: zmienna Forge `QMETRY_API_KEY` (szyfrowana, ustawiana przez platforme z sekretu organizacji) - nie w kodzie
- srodowiska: TEST -> Forge `development`, UAT -> `staging`, PROD -> `production`; wszystkie na jednej stronie Jira
- testy logiki: `npm test` (node --test)

Zasady repo jak w kazdym komponencie platformy: PR do `main` z kluczem Story/Bug w tytule, squash merge,
wydanie sterowane zadaniem Release w Jira (FRG).
