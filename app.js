'use strict';

(() => {
  const calc = globalThis.auPaygNetCalc;
  const shell = globalThis.calcKitShell;
  if (!calc || !shell) return;

  const { STORAGE_KEYS, PRESETS, stateSchema } = calc;
  const FIELD_IDS = ['annualSalaryAud', 'includesSuper'];
  const VALID_YES_NO = new Set(['no', 'yes']);

  const storage = shell.createStorageAdapter(STORAGE_KEYS, stateSchema);
  let currentLang = 'en';
  let runtime = calc.createDefaultRuntimeState();
  let drafts = {};
  let undoSnapshot = null;
  let undoTimer = null;
  let lastResult = null;

  function getDict() {
    const m = typeof messages !== 'undefined' ? messages : {};
    return m[currentLang] || m.en || {};
  }

  function setLang(lang, persist = true) {
    currentLang = lang === 'zh-TW' ? 'zh-TW' : 'en';
    document.documentElement.lang = currentLang;
    const sel = document.getElementById('langSelect');
    if (sel) sel.value = currentLang;
    if (persist) storage.safeSet(STORAGE_KEYS.lang, currentLang);
    const d = getDict();
    if (d.title) document.title = d.title;
    document.querySelectorAll('[data-text]').forEach(el => {
      const k = el.dataset.text;
      if (k && d[k]) el.textContent = d[k];
    });
    document.querySelectorAll('[data-title]').forEach(el => {
      const k = el.dataset.title;
      if (k && d[k]) el.title = d[k];
    });
    render();
  }

  function armUndo(prevRuntime, prevDrafts) {
    undoSnapshot = { runtime: { ...prevRuntime }, drafts: { ...prevDrafts } };
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => { undoSnapshot = null; renderAlerts(); }, 8000);
  }

  function syncInputsToDom() {
    const st = storage.getState();
    FIELD_IDS.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      const val = Object.prototype.hasOwnProperty.call(drafts, id) ? drafts[id] : runtime[id];
      const strVal = String(val);
      if (el.value !== strVal) el.value = strVal;
      el.setAttribute('aria-invalid', Object.prototype.hasOwnProperty.call(drafts, id) ? 'true' : 'false');
    });

    const toggle = document.getElementById('saveToggle');
    if (toggle) toggle.checked = st.storageOptIn;
    const hasSavedControls = st.storageOptIn || st.storageCorruptError || st.conflictPending || st.clearFailedError;
    const clearBtn = document.getElementById('clearSavedBtn');
    const confirmBtn = document.getElementById('confirmClearBtn');
    const cancelBtn = document.getElementById('cancelClearBtn');
    if (clearBtn) clearBtn.hidden = !hasSavedControls || st.pendingClearConfirm;
    if (confirmBtn) confirmBtn.hidden = !hasSavedControls || !st.pendingClearConfirm;
    if (cancelBtn) cancelBtn.hidden = !hasSavedControls || !st.pendingClearConfirm;
  }

  function renderAlerts() {
    const host = document.getElementById('alertHost');
    if (!host) return;
    host.textContent = '';
    const d = getDict();
    const st = storage.getState();

    if (undoSnapshot) {
      const box = document.createElement('div');
      box.className = 'alert alert-warn';
      const p = document.createElement('span');
      p.textContent = d.undoNotice;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-sm';
      btn.textContent = d.undoBtn;
      btn.onclick = () => {
        if (!undoSnapshot) return;
        runtime = { ...undoSnapshot.runtime };
        drafts = { ...undoSnapshot.drafts };
        undoSnapshot = null;
        clearTimeout(undoTimer);
        if (storage.getState().storageOptIn && Object.keys(drafts).length === 0) {
          storage.writeStateV2(runtime, false);
        }
        render();
      };
      box.append(p, btn);
      host.appendChild(box);
    }

    if (st.clearFailedError) {
      const box = document.createElement('div');
      box.className = 'alert alert-danger';
      const p = document.createElement('span');
      p.textContent = d.clearFailedNotice;
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'btn-sm btn-danger';
      retryBtn.textContent = d.retryClear;
      retryBtn.onclick = () => { storage.clearAllAppStorage(); render(); };
      box.append(p, retryBtn);
      host.appendChild(box);
    }

    if (st.storageCorruptError) {
      const box = document.createElement('div');
      box.className = 'alert alert-danger';
      const p = document.createElement('span');
      p.textContent = d.corruptNotice;
      if (!st.pendingRecoverConfirm) {
        const startBtn = document.createElement('button');
        startBtn.type = 'button';
        startBtn.className = 'btn-sm';
        startBtn.textContent = d.recoverDefaults;
        startBtn.onclick = () => { storage.setPendingRecoverConfirm(true); renderAlerts(); };
        box.append(p, startBtn);
      } else {
        const clearOnlyBtn = document.createElement('button');
        clearOnlyBtn.type = 'button';
        clearOnlyBtn.className = 'btn-sm btn-danger';
        clearOnlyBtn.textContent = d.clearCorruptOnly;
        clearOnlyBtn.onclick = () => { storage.clearAllAppStorage(); render(); };
        const clearResetBtn = document.createElement('button');
        clearResetBtn.type = 'button';
        clearResetBtn.className = 'btn-sm btn-danger';
        clearResetBtn.textContent = d.resetInputsToo;
        clearResetBtn.onclick = () => {
          armUndo(runtime, drafts);
          if (storage.clearAllAppStorage()) {
            runtime = calc.createDefaultRuntimeState();
            drafts = {};
          }
          render();
        };
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn-sm';
        cancelBtn.textContent = d.cancelBtn;
        cancelBtn.onclick = () => { storage.setPendingRecoverConfirm(false); renderAlerts(); };
        box.append(p, clearOnlyBtn, clearResetBtn, cancelBtn);
      }
      host.appendChild(box);
    }

    if (st.conflictPending) {
      const box = document.createElement('div');
      box.className = 'alert alert-warn';
      const p = document.createElement('span');
      p.textContent = d.conflictNotice;
      const reloadBtn = document.createElement('button');
      reloadBtn.type = 'button';
      reloadBtn.className = 'btn-sm';
      reloadBtn.textContent = d.reloadLatest;
      reloadBtn.onclick = () => {
        const loaded = storage.reloadLatestFromStorage();
        if (loaded.ok) { runtime = loaded.runtime; drafts = {}; }
        render();
      };
      const overwriteBtn = document.createElement('button');
      overwriteBtn.type = 'button';
      overwriteBtn.className = 'btn-sm';
      overwriteBtn.textContent = d.overwriteSaved;
      overwriteBtn.onclick = () => {
        storage.clearConflict();
        storage.writeStateV2(runtime, true, true);
        render();
      };
      box.append(p, reloadBtn, overwriteBtn);
      host.appendChild(box);
    }
  }

  function render() {
    const mBox = document.getElementById('manualCopyBox');
    const mArea = document.getElementById('manualCopyArea');
    if (mBox) mBox.hidden = true;
    if (mArea) mArea.value = '';

    syncInputsToDom();
    renderAlerts();

    const d = getDict();
    const res = calc.evaluateRuntimeWithDrafts(runtime, drafts);
    lastResult = res;

    const statusEl = document.getElementById('statusBanner');
    const actionBtns = ['copyBtn', 'csvBtn', 'printBtn'].map(id => document.getElementById(id));
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const OUTPUT_IDS = [
      'msNetYearVal', 'msNetMonthVal', 'msSuperVal',
      'kpiNetYearVal', 'kpiNetMonthVal', 'kpiSuperVal', 'kpiEffRateVal',
      'rowGrossVal', 'rowSuperVal', 'rowPackageVal', 'rowIncomeTaxVal',
      'rowMedicareVal', 'rowMedicareBandVal', 'rowTotalTaxVal', 'rowMarginalVal',
      'rowNetAnnualVal', 'rowNetMonthlyVal', 'rowNetFortnightlyVal', 'rowNetWeeklyVal'
    ];

    if (!res.ok) {
      if (res.errorField) {
        const badEl = document.getElementById(res.errorField);
        if (badEl) badEl.setAttribute('aria-invalid', 'true');
      }
      if (statusEl) {
        statusEl.className = 'status-banner status-danger';
        statusEl.textContent = d.errInvalidInput + (res.errorField ? ' (' + res.errorField + ')' : '');
      }
      OUTPUT_IDS.forEach(id => setText(id, '—'));
      actionBtns.forEach(b => { if (b) b.disabled = true; });
      return;
    }
    actionBtns.forEach(b => { if (b) b.disabled = false; });

    setText('msNetYearVal', calc.formatAudCompact(res.annualNetCents));
    setText('msNetMonthVal', calc.formatAudCompact(res.monthlyNetCents));
    setText('msSuperVal', calc.formatAudCompact(res.superCents));

    setText('kpiNetYearVal', calc.formatAudCents(res.annualNetCents));
    setText('kpiNetMonthVal', calc.formatAudCents(res.monthlyNetCents));
    setText('kpiSuperVal', calc.formatAudCents(res.superCents));
    setText('kpiEffRateVal', calc.formatBpPercent(res.effectiveTaxRateBp));

    const medLabelMap = {
      EXEMPT: d.medExempt,
      SHADE_IN: d.medShadeIn,
      FULL_2PCT: d.medFull
    };
    setText('rowGrossVal', calc.formatAudCents(res.taxableGrossCents));
    setText('rowSuperVal', calc.formatAudCents(res.superCents));
    setText('rowPackageVal', calc.formatAudCents(res.totalPackageCents));
    setText('rowIncomeTaxVal', calc.formatAudCents(res.incomeTaxCents));
    setText('rowMedicareVal', calc.formatAudCents(res.medicareLevyCents));
    setText('rowMedicareBandVal', medLabelMap[res.medicareStatus] || res.medicareStatus);
    setText('rowTotalTaxVal', calc.formatAudCents(res.totalTaxAndLevyCents));
    setText('rowMarginalVal', res.marginalRatePct + '%');
    setText('rowNetAnnualVal', calc.formatAudCents(res.annualNetCents));
    setText('rowNetMonthlyVal', calc.formatAudCents(res.monthlyNetCents));
    setText('rowNetFortnightlyVal', calc.formatAudCents(res.fortnightlyNetCents));
    setText('rowNetWeeklyVal', calc.formatAudCents(res.weeklyNetCents));

    let bannerCls = 'status-ok';
    let bannerMsg = d.stStandard;
    if (res.marginalRatePct === 0) {
      bannerCls = 'status-ok';
      bannerMsg = d.stTaxFree;
    } else if (res.medicareStatus === 'EXEMPT') {
      bannerCls = 'status-info';
      bannerMsg = d.stMedExempt;
    } else if (res.medicareStatus === 'SHADE_IN') {
      bannerCls = 'status-info';
      bannerMsg = d.stMedShade;
    }
    if (statusEl) {
      statusEl.className = 'status-banner ' + bannerCls;
      statusEl.textContent = bannerMsg;
    }
  }

  function showToast(text) {
    const el = document.getElementById('toastStatus');
    if (!el) return;
    el.textContent = text;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { el.textContent = ''; }, 3000);
  }

  function onFieldInput(id, raw) {
    let valid = false;
    let nextVal = raw;

    if (id === 'annualSalaryAud') {
      valid = calc.parseExactMoneyCents(raw, 0n, 100000000n) !== null;
      nextVal = raw.trim();
    } else if (id === 'includesSuper') {
      const v = calc.parseStrictEnum(raw, VALID_YES_NO);
      valid = v !== null;
      nextVal = v;
    }

    if (valid) {
      delete drafts[id];
      runtime = { ...runtime, [id]: nextVal };
      storage.setDirty(true);
      if (storage.getState().storageOptIn && Object.keys(drafts).length === 0) {
        storage.writeStateV2(runtime, false);
      }
    } else {
      drafts = { ...drafts, [id]: raw };
    }
    render();
  }

  function buildSummaryText() {
    if (!lastResult || !lastResult.ok) return '';
    const r = lastResult;
    const d = getDict();
    if (currentLang === 'zh-TW') {
      return [
        d.title,
        `應稅底薪：${calc.formatAudCents(r.taxableGrossCents)}｜12% 退休金：${calc.formatAudCents(r.superCents)}｜總包：${calc.formatAudCents(r.totalPackageCents)}`,
        `所得稅：${calc.formatAudCents(r.incomeTaxCents)}｜Medicare 健保稅：${calc.formatAudCents(r.medicareLevyCents)}｜實質稅率：${calc.formatBpPercent(r.effectiveTaxRateBp)}`,
        `年實領：${calc.formatAudCents(r.annualNetCents)}｜月實領：${calc.formatAudCents(r.monthlyNetCents)}｜雙週實領：${calc.formatAudCents(r.fortnightlyNetCents)}`
      ].join('\n');
    }
    return [
      d.title,
      `Taxable Base: ${calc.formatAudCents(r.taxableGrossCents)} | 12% Super: ${calc.formatAudCents(r.superCents)} | Total Package: ${calc.formatAudCents(r.totalPackageCents)}`,
      `Income Tax: ${calc.formatAudCents(r.incomeTaxCents)} | Medicare Levy: ${calc.formatAudCents(r.medicareLevyCents)} | Effective Rate: ${calc.formatBpPercent(r.effectiveTaxRateBp)}`,
      `Annual Net: ${calc.formatAudCents(r.annualNetCents)} | Monthly Net: ${calc.formatAudCents(r.monthlyNetCents)} | Fortnightly Net: ${calc.formatAudCents(r.fortnightlyNetCents)}`
    ].join('\n');
  }

  function exportCsv() {
    if (!lastResult || !lastResult.ok) return;
    const r = lastResult;
    const d = getDict();
    const rows = [
      [currentLang === 'zh-TW' ? '項目' : 'Metric', currentLang === 'zh-TW' ? '數值' : 'Value'],
      ['Rule Set', calc.LAW_META.ruleSetId],
      [d.lblSalary, runtime.annualSalaryAud],
      [d.lblIncludesSuper, runtime.includesSuper],
      [d.rowGross, calc.formatCentsToInput(r.taxableGrossCents)],
      [d.rowSuper, calc.formatCentsToInput(r.superCents)],
      [d.rowPackage, calc.formatCentsToInput(r.totalPackageCents)],
      [d.rowIncomeTax, calc.formatCentsToInput(r.incomeTaxCents)],
      [d.rowMedicare, calc.formatCentsToInput(r.medicareLevyCents)],
      [d.rowMedicareBand, r.medicareStatus],
      [d.rowTotalTax, calc.formatCentsToInput(r.totalTaxAndLevyCents)],
      [d.rowMarginal, r.marginalRatePct + '%'],
      [d.rowNetAnnual, calc.formatCentsToInput(r.annualNetCents)],
      [d.rowNetMonthly, calc.formatCentsToInput(r.monthlyNetCents)],
      [d.rowNetFortnightly, calc.formatCentsToInput(r.fortnightlyNetCents)],
      [d.rowNetWeekly, calc.formatCentsToInput(r.weeklyNetCents)],
      [d.kpiEffRate, calc.formatBpPercent(r.effectiveTaxRateBp)]
    ];
    shell.exportCsvFile('au-payg-net-2026-27.csv', rows);
    showToast(d.csvDone);
  }

  function boot() {
    const relEl = document.getElementById('activeVersion');
    if (relEl && typeof RELEASE === 'string') relEl.textContent = RELEASE;

    const savedLang = storage.safeGet(STORAGE_KEYS.lang);
    const initialLang = (savedLang.ok && (savedLang.value === 'en' || savedLang.value === 'zh-TW'))
      ? savedLang.value
      : 'en';

    const booted = storage.bootFromStorage();
    if (booted.restored && booted.runtime) runtime = booted.runtime;

    FIELD_IDS.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', e => onFieldInput(id, e.target.value));
        el.addEventListener('change', e => onFieldInput(id, e.target.value));
      }
    });

    document.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        if (!PRESETS[key]) return;
        armUndo(runtime, drafts);
        runtime = { ...PRESETS[key] };
        drafts = {};
        if (storage.getState().storageOptIn) storage.writeStateV2(runtime, false);
        render();
      });
    });

    document.getElementById('resetBtn')?.addEventListener('click', () => {
      armUndo(runtime, drafts);
      runtime = calc.createDefaultRuntimeState();
      drafts = {};
      if (storage.getState().storageOptIn) storage.writeStateV2(runtime, false);
      render();
    });

    document.getElementById('langSelect')?.addEventListener('change', e => setLang(e.target.value, true));

    document.getElementById('saveToggle')?.addEventListener('change', e => {
      if (e.target.checked) {
        if (storage.getState().storageCorruptError) { e.target.checked = false; render(); return; }
        storage.setPendingClearConfirm(false);
        storage.writeStateV2(runtime, true);
      } else {
        e.target.checked = true;
        storage.setPendingClearConfirm(true);
      }
      render();
    });

    document.getElementById('clearSavedBtn')?.addEventListener('click', () => {
      storage.setPendingClearConfirm(true);
      render();
    });
    document.getElementById('confirmClearBtn')?.addEventListener('click', () => {
      storage.clearAllAppStorage();
      render();
    });
    document.getElementById('cancelClearBtn')?.addEventListener('click', () => {
      storage.setPendingClearConfirm(false);
      render();
    });

    const mBox = document.getElementById('manualCopyBox');
    const mArea = document.getElementById('manualCopyArea');
    document.getElementById('closeManualCopyBtn')?.addEventListener('click', () => {
      if (mBox) mBox.hidden = true;
      if (mArea) mArea.value = '';
    });

    document.getElementById('copyBtn')?.addEventListener('click', async () => {
      const text = buildSummaryText();
      if (!text) return;
      const ok = await shell.copyTextWithFallback(text, mBox, mArea);
      showToast(ok ? getDict().copied : getDict().copyFailed);
    });

    document.getElementById('csvBtn')?.addEventListener('click', exportCsv);

    document.getElementById('shareBtn')?.addEventListener('click', async () => {
      const url = shell.getCleanShareUrl('au-payg-net', location);
      const ok = await shell.copyTextWithFallback(url, mBox, mArea);
      showToast(ok ? getDict().shared : getDict().copyFailed);
    });

    document.getElementById('printBtn')?.addEventListener('click', () => window.print());

    const dialog = document.getElementById('aboutDialog');
    document.getElementById('aboutBtn')?.addEventListener('click', () => dialog?.showModal?.());
    document.getElementById('closeAboutBtn')?.addEventListener('click', () => dialog?.close?.());

    window.addEventListener('storage', e => {
      if (storage.handleCrossTabStorageEvent(e)) render();
    });

    globalThis.webAppCanReload = () => {
      const st = storage.getState();
      return !st.dirtyUnsaved && !st.conflictPending && Object.keys(drafts).length === 0;
    };
    setLang(initialLang, false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
