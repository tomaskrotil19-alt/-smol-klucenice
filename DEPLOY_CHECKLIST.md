# SMOL Klučenice – deploy checklist

Připravená verze: **6.0**

## Co je hotové v GitHubu

- responzivní veřejná hlavní stránka
- Aktuality: zobrazení + administrace
- Akce: zobrazení + administrace
- Fotogalerie: nahrání JPG/PNG/WebP do Netlify Blobs + mazání + zobrazení
- Kontakty a základní nastavení webu
- členská sekce `/members/`
- přihlášení, obnova hesla a přijetí pozvánky
- bezpečné serverové odhlášení
- správa rolí člen / administrátor
- mobilní zobrazení
- no-cache hlavičky pro login/admin/members

## Až se obnoví Netlify kredity

1. Netlify → projekt `cosmic-bunny-d2c0db` → Deploys.
2. Ověřit, že production deploys už nejsou paused.
3. Spustit jeden nový production deploy z nejnovějšího commitu na `main` (pokud se nespustí automaticky).
4. Na `smolklucenice.cz/admin/` ověřit text **verze 6.0**.
5. Otestovat:
   - přihlášení správce,
   - odhlášení,
   - přidání/smazání Aktuality,
   - přidání/smazání Akce,
   - nahrání/smazání fotografie,
   - uložení Kontaktů,
   - načtení seznamu členů a změnu role,
   - přihlášení běžného člena do `/members/`,
   - mobilní zobrazení.
6. Pokud vše funguje, ponechat auto-publishing zapnutý.

## Poznámka

Obsah je ukládán v site-wide Netlify Blobs store `smol-content` v regionu `eu-central-1`.
