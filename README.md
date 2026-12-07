# farol

Publica a sujeira de cada workspace do Herdr como metadata na sidebar — sem
abrir nada. É o complemento passivo do `cockpit`: você vê "2 sujos · 4 atrás"
na própria linha do workspace.

```
[ui.sidebar.spaces]  acme        main        2 sujos · 4 atrás
```

## Como funciona

A cada minuto, o `farol`:

1. lê `herdr workspace list` e `herdr pane list --workspace` para descobrir os
   diretórios usados por cada workspace;
2. mede cada checkout com `git status --porcelain=v2 --branch`;
3. publica `dirty` e `behind` com
   `herdr workspace report-metadata <ws> --source farol --ttl-ms 180000`.

`dirty` é quantos checkouts do workspace têm mudança; `behind` é quantos estão
atrás do remoto. Workspaces com vários repos (como "projects") viram um
resumo, não o estado de um repo só.

## Instalação

```sh
npm install
npm run build
install -m 0755 farol-bin ~/.local/bin/farol
mkdir -p ~/.config/systemd/user
cp systemd/farol.* ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now farol.timer
```

Confira:

```sh
systemctl --user list-timers farol.timer
journalctl --user -u farol.service -n 5 --no-pager
```

## Sidebar

Acrescente ao `~/.config/herdr/config.toml` (só adiciona linhas; os defaults
são preservados):

```toml
[ui.sidebar.spaces]
rows = [
  ["state_icon", "workspace"],
  ["branch", "git_status"],
  [
    { token = "$dirty", fg = "#fb4934", bold = true, rules = [{ equals = "0 sujos", hide = true }] },
    { token = "$behind", fg = "#fabd2f", rules = [{ equals = "0 atrás", hide = true }] },
  ],
]
```

Depois: `herdr config check && herdr server reload-config`.

## Remover

```sh
systemctl --user disable --now farol.timer
rm ~/.config/systemd/user/farol.{service,timer} ~/.local/bin/farol
systemctl --user daemon-reload
```

E apague as linhas de `[ui.sidebar.spaces]` se quiser a sidebar padrão.

## Variáveis

- `HERDR_BIN` — caminho do herdr (padrão `~/.local/bin/herdr`).
- `FAROL_TTL_MS` — validade da metadata (padrão 180000).

## Teste manual

```sh
farol --dry-run   # mostra o que reportaria, sem tocar no Herdr
farol             # reporta agora
```
