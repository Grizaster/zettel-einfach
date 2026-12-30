<script lang="ts">
  import type { Settings } from "$lib/db/schema";

  let { theme }: { theme: Settings["pdfTheme"] } = $props();
</script>

<!-- A miniature invoice sheet that mirrors the three print themes in invoice.css. -->
<div class="preview-sheet" data-theme={theme} aria-hidden="true">
  <div class="sender"></div>

  <div class="head">
    <div class="address">
      <span class="line" style="width: 78%"></span>
      <span class="line" style="width: 64%"></span>
      <span class="line" style="width: 70%"></span>
    </div>
    <div class="meta">
      <span class="line" style="width: 100%"></span>
      <span class="line" style="width: 82%"></span>
      <span class="line" style="width: 100%"></span>
    </div>
  </div>

  <div class="subject">Rechnung</div>

  <div class="table">
    <div class="table-head">
      <span class="cell-desc"></span>
      <span class="cell-qty"></span>
      <span class="cell-amount"></span>
    </div>
    <div class="row">
      <span class="line" style="width: 88%"></span>
      <span class="cell-qty"></span>
      <span class="cell-amount"></span>
    </div>
    <div class="row">
      <span class="line" style="width: 68%"></span>
      <span class="cell-qty"></span>
      <span class="cell-amount"></span>
    </div>
    <div class="row last">
      <span class="line" style="width: 76%"></span>
      <span class="cell-qty"></span>
      <span class="cell-amount"></span>
    </div>
  </div>

  <div class="totals">
    <div class="total-row">
      <span class="line" style="width: 48%"></span>
      <span class="line" style="width: 28%"></span>
    </div>
    <div class="total-row">
      <span class="line" style="width: 32%"></span>
      <span class="line" style="width: 24%"></span>
    </div>
    <div class="total-row grand">
      <span class="line" style="width: 40%"></span>
      <span class="line" style="width: 30%"></span>
    </div>
  </div>

  <div class="footer"></div>
</div>

<style>
  .preview-sheet {
    --text: #222222;
    --muted: #9a9a9a;
    --accent: #222222;
    --head-bg: #efefef;
    --head-color: #222222;
    --head-rule: transparent;
    --row-rule: #e2e2e2;
    --grand-rule: #222222;
    --footer-rule: #cfcfcf;
    --soft-bg: #f5f5f5;

    display: flex;
    width: 7.5rem;
    aspect-ratio: 210 / 297;
    flex-direction: column;
    gap: 0.45rem;
    padding: 0.7rem 0.55rem 0.5rem 0.65rem;
    overflow: hidden;
    border: 1px solid rgb(0 0 0 / 0.1);
    border-radius: 2px;
    background: white;
    color: var(--text);
    font-family: Helvetica, Arial, sans-serif;
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
  }

  .preview-sheet[data-theme="modern"] {
    --text: #1f2933;
    --muted: #8d97a3;
    --accent: #0b5d6b;
    --head-bg: #e2eef0;
    --head-color: #0b5d6b;
    --row-rule: #dbe7ea;
    --grand-rule: #0b5d6b;
    --footer-rule: #0b5d6b;
    --soft-bg: #eef6f7;
  }

  .preview-sheet[data-theme="minimal"] {
    --text: #111111;
    --muted: #a8a8a8;
    --accent: #111111;
    --head-bg: transparent;
    --head-color: #7a7a7a;
    --head-rule: #111111;
    --row-rule: transparent;
    --grand-rule: #111111;
    --footer-rule: #dddddd;
    --soft-bg: transparent;
  }

  .sender {
    width: 46%;
    height: 1px;
    margin-bottom: 0.1rem;
    background: var(--muted);
    opacity: 0.7;
  }

  .head {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .address,
  .meta {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .address {
    width: 46%;
  }

  .meta {
    width: 34%;
    align-items: flex-end;
    margin-top: 0.35rem;
  }

  .line {
    display: block;
    height: 1.5px;
    border-radius: 1px;
    background: var(--muted);
    opacity: 0.8;
  }

  .subject {
    margin-top: 0.15rem;
    color: var(--accent);
    font-size: 0.58rem;
    font-weight: 700;
    letter-spacing: 0.01em;
  }

  .table {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    margin-top: 0.1rem;
  }

  .table-head,
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.35rem;
    padding: 0.16rem 0.18rem;
  }

  .table-head {
    border-bottom: 1px solid var(--head-rule);
    background: var(--head-bg);
    color: var(--head-color);
  }

  .table-head span {
    display: block;
    height: 2px;
    border-radius: 1px;
    background: var(--head-color);
    opacity: 0.85;
  }

  .cell-desc {
    width: 46%;
  }

  .cell-qty {
    width: 16%;
    flex-shrink: 0;
    height: 2px;
    border-radius: 1px;
    background: var(--muted);
    opacity: 0.7;
  }

  .cell-amount {
    width: 22%;
    flex-shrink: 0;
    height: 2px;
    border-radius: 1px;
    background: var(--muted);
    opacity: 0.7;
  }

  .row {
    border-bottom: 1px solid var(--row-rule);
  }

  .row .line {
    flex: 1;
    min-width: 0;
  }

  .row.last {
    border-bottom: 1px solid var(--text);
    opacity: 0.9;
  }

  .totals {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    width: 48%;
    margin-top: auto;
    margin-left: auto;
  }

  .total-row {
    display: flex;
    justify-content: space-between;
    gap: 0.3rem;
  }

  .total-row .line {
    opacity: 0.65;
  }

  .total-row.grand {
    margin-top: 0.15rem;
    padding-top: 0.22rem;
    border-top: 1.5px solid var(--grand-rule);
  }

  .total-row.grand .line {
    height: 2px;
    background: var(--accent);
    opacity: 0.9;
  }

  .footer {
    margin-top: 0.35rem;
    padding-top: 0.22rem;
    border-top: 1px solid var(--footer-rule);
  }
</style>
