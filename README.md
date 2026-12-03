# Un’app Angular classica che usa un componente remoto

**A consuma, B pubblica.** In A premi «Carica il componente di B», poi «Saluta da B»: A mostra **Ciao da B!**. In B puoi provare lo stesso componente direttamente, senza contattare A.

## Avvio con `npm start`

La demo usa Angular e Angular Elements **22.3.2**, Angular CLI **22.3.0**, TypeScript **6.0.3**, Node.js **26.6.0** e npm **11.18.0**. Dalla radice:

```bash
npm --prefix app-a-host ci
npm --prefix app-b-provider ci
```

Poi avvia un comando per terminale:

```bash
# Terminale 1 — http://127.0.0.1:4300/app-b/
npm --prefix app-b-provider start
```

```bash
# Terminale 2 — http://127.0.0.1:4200/app-a/
npm --prefix app-a-host start
```

Entrambi eseguono `ng serve`; non serve un build preliminare. Se hai ancora aperti i dev server della versione precedente, riavviali. Solo A ha un proxy: inoltra `/app-b/**` a B.

## Tre file per capire il flusso

1. [`app-a-host/src/main.ts`](app-a-host/src/main.ts) fa il normale bootstrap Angular con `bootstrapApplication(AppComponent)`. A non installa `@angular/elements` e non registra alcun Custom Element.
2. [`app-a-host/src/app.component.ts`](app-a-host/src/app.component.ts) importa `/app-b/main.js?widget=1` solo al clic, poi mostra `<saluto-da-b (saluto)="ricevi($event)">`. `CUSTOM_ELEMENTS_SCHEMA` consente di scrivere il tag esterno nel template Angular; non lo registra. Il messaggio è una stringa in `event.detail`.
3. [`app-b-provider/src/main.ts`](app-b-provider/src/main.ts) è l’unico file che usa `createCustomElement()` e registra `<saluto-da-b>`. Con `?widget=1` registra il widget senza avviare la pagina B. Senza la query avvia la pagina B e usa lo stesso componente direttamente come componente Angular.

## Produzione e aggiornamento indipendente

```bash
npm --prefix app-a-host run build
npm --prefix app-b-provider run build
node serve.mjs
```

Apri [A](http://127.0.0.1:8080/app-a/) e [B](http://127.0.0.1:8080/app-b/). Ogni app ha un solo build e `serve.mjs` li pubblica sulla stessa origine. In questa demo il widget riusa il bundle di B, incluso il suo runtime Angular, anziché avere un bundle dedicato.

Per provare un aggiornamento, cambia `Ciao da B!` nel `main.ts` di B, esegui **solo** `npm --prefix app-b-provider run build`, poi ricarica A e premi di nuovo entrambi i pulsanti. A mostrerà il nuovo testo senza essere ricompilata, purché tag ed evento restino compatibili.

Per ripetere le verifiche in Google Chrome: `node verify.mjs --dev` con i due dev server attivi, oppure `node verify.mjs` con `serve.mjs` attivo.
