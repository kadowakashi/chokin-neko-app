(() => {
  "use strict";

  const SUPPORTED_BACKUP_VERSIONS = new Set([1, 2]);
  const ROOT_FIELDS = new Set(["backupVersion", "exportedAt", "appVersion", "data"]);
  const DATA_FIELDS = new Set(["version", "entries", "settings", "futureSettings", "quickAmounts", "catCollection", "catCoins", "savingsGoal", "goalHistory", "badgeState", "dailyNotes", "catLife", "catLifeEvents", "catLifeFinancial", "catLifeFinancialActivation", "catLifeGoalProgression", "catLifeGoalProgressionActivation"]);
  const CAT_LIFE_ROOT_FIELDS = new Set(["schemaVersion", "economyFormulaVersion", "goalFormulaVersion", "updatedAt", "cats"]);
  const V1_CAT_LIFE_BLOCKED_MESSAGE = "このバックアップは、猫たちの暮らしを始める前の形式です。現在の猫たちの暮らしを保持したまま安全に復元できないため、復元を中止しました。新しい形式のバックアップを使用してください。";
  let options = {};
  let candidate = null;
  let restoring = false;

  const $ = (selector) => document.querySelector(selector);
  const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const plainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

  function inspectStoredCatLifeForV1Restore(raw) {
    if (raw === null) return { allowed: true, status: "absent", meaningful: false, catCount: 0 };
    let root;
    try { root = JSON.parse(raw); }
    catch { return { allowed: false, status: "corrupted", meaningful: true, catCount: null }; }
    const keys = plainObject(root) ? Object.keys(root) : [];
    const validEmptyCapableRoot = plainObject(root)
      && keys.every((key) => CAT_LIFE_ROOT_FIELDS.has(key))
      && keys.length === CAT_LIFE_ROOT_FIELDS.size
      && root.schemaVersion === 1
      && root.economyFormulaVersion === 1
      && root.goalFormulaVersion === 1
      && typeof root.updatedAt === "string"
      && Number.isFinite(Date.parse(root.updatedAt))
      && plainObject(root.cats)
      && Object.keys(root.cats).every((catId) => /^[a-z][a-z0-9_]*$/.test(catId));
    if (!validEmptyCapableRoot) return { allowed: false, status: "corrupted", meaningful: true, catCount: null };
    const catCount = Object.keys(root.cats).length;
    if (catCount === 0) return { allowed: true, status: "empty", meaningful: false, catCount: 0 };
    return { allowed: false, status: "meaningful", meaningful: true, catCount };
  }

  function preflightBackupV1Restore(backup, storedCatLifeRaw, storedEventRaw = null, storedFinancialRaw = null, storedProgressionRaw = null) {
    if (backup?.backupVersion !== 1) return { allowed: true, status: "not_v1", meaningful: false, catCount: 0 };
    const inspection = inspectStoredCatLifeForV1Restore(storedCatLifeRaw);
    if (!inspection.allowed) return { ...inspection, message: V1_CAT_LIFE_BLOCKED_MESSAGE };
    if (storedEventRaw !== null) return { allowed: false, status: "event_history_present", meaningful: true, catCount: inspection.catCount, message: V1_CAT_LIFE_BLOCKED_MESSAGE };
    if (storedFinancialRaw !== null) return { allowed: false, status: "financial_history_present", meaningful: true, catCount: inspection.catCount, message: V1_CAT_LIFE_BLOCKED_MESSAGE };
    if (storedProgressionRaw !== null) return { allowed: false, status: "goal_progression_present", meaningful: true, catCount: inspection.catCount, message: V1_CAT_LIFE_BLOCKED_MESSAGE };
    return inspection;
  }

  function metadataDate(value) {
    if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return "記録なし";
    return new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  }

  function versionText(value) {
    if (typeof value !== "string" || !value.trim()) return "記録なし";
    const text = value.trim();
    return text.startsWith("v") ? text : `v${text}`;
  }

  function warning(level, message) {
    return { level, message };
  }

  function analyzeBackup(backup, fileName = "", catLifeInspection = null) {
    if (!plainObject(backup)) return { restorable: false, error: "バックアップのルート形式が正しくありません。" };
    if (!SUPPORTED_BACKUP_VERSIONS.has(backup.backupVersion)) return { restorable: false, error: "対応していないバックアップ形式です。" };
    if (!plainObject(backup.data)) return { restorable: false, error: "復元に必要なデータ領域がありません。" };
    const mainState = options.normalizeMainData?.(backup.data);
    if (!mainState) return { restorable: false, error: "貯金記録または設定を読み取れません。" };

    const data = backup.data;
    const has = {
      collection: owns(data, "catCollection"),
      coins: owns(data, "catCoins"),
      goal: owns(data, "savingsGoal"),
      history: owns(data, "goalHistory"),
      badges: owns(data, "badgeState"),
      dailyNotes: owns(data, "dailyNotes"),
      catLife: backup.backupVersion === 2 && owns(data, "catLife"),
      catLifeEvents: backup.backupVersion === 2 && owns(data, "catLifeEvents"),
      catLifeFinancial: backup.backupVersion === 2 && owns(data, "catLifeFinancial"),
      catLifeFinancialActivation: backup.backupVersion === 2 && owns(data, "catLifeFinancialActivation"),
      catLifeGoalProgression: backup.backupVersion === 2 && owns(data, "catLifeGoalProgression"),
      catLifeGoalProgressionActivation: backup.backupVersion === 2 && owns(data, "catLifeGoalProgressionActivation"),
    };
    const inspections = {
      collection: window.ChokinCollection.inspectData(has.collection ? data.catCollection : null),
      coins: window.ChokinCoins.inspectData(has.coins ? data.catCoins : null),
      goal: window.ChokinSavingsGoal.inspectData(has.goal ? data.savingsGoal : null),
      history: window.ChokinGoalHistory.inspectData(has.history ? data.goalHistory : null),
      badges: window.ChokinBadges.inspectData(has.badges ? data.badgeState : null),
      dailyNotes: window.ChokinDailyNotes.inspectData(has.dailyNotes ? data.dailyNotes : null),
      catLife: catLifeInspection,
      catLifeEvents: catLifeInspection?.catLifeEvents || { present: false, valid: true, state: null },
      catLifeFinancial: catLifeInspection?.catLifeFinancial || { present: false, valid: !has.catLifeFinancial, state: null },
      catLifeFinancialActivation: catLifeInspection?.catLifeFinancialActivation || { present: false, valid: !has.catLifeFinancialActivation, state: null },
      catLifeGoalProgression: catLifeInspection?.catLifeGoalProgression || { present: false, valid: !has.catLifeGoalProgression, state: null },
      catLifeGoalProgressionActivation: catLifeInspection?.catLifeGoalProgressionActivation || { present: false, valid: !has.catLifeGoalProgressionActivation, state: null },
    };
    if (backup.backupVersion === 2) {
      if (!has.catLife) return { restorable: false, error: "猫の暮らしデータがありません。" };
      if (!catLifeInspection?.catLife?.valid) return { restorable: false, error: "猫の暮らしデータが壊れているため、安全に復元できません。" };
      if (has.catLifeEvents && !inspections.catLifeEvents.valid) return { restorable: false, error: "猫たちのできごと履歴が壊れているため、安全に復元できません。" };
      if (has.catLifeFinancial && !inspections.catLifeFinancial.valid) return { restorable: false, error: "猫たちの資産変動の記録を安全に復元できません。現在のデータは変更されていません。" };
      if (has.catLifeFinancialActivation && !inspections.catLifeFinancialActivation.valid) return { restorable: false, error: "猫たちのお金の開始設定を安全に復元できません。現在のデータは変更されていません。" };
      if ((has.catLifeGoalProgression && !inspections.catLifeGoalProgression.valid) || (has.catLifeGoalProgressionActivation && !inspections.catLifeGoalProgressionActivation.valid)) return { restorable: false, error: "猫たちの貯金の歩みを安全に復元できません。現在のデータは変更されていません。" };
      const requiredV2 = ["catCollection", "catCoins", "savingsGoal", "goalHistory", "badgeState", "dailyNotes"];
      if (requiredV2.some(key => !owns(data, key))) return { restorable: false, error: "backupVersion 2の必須データが不足しています。" };
      if (inspections.collection.state !== "ok" || inspections.coins.state !== "ok" || !inspections.goal.valid || !inspections.history.valid || inspections.history.state === "partial" || !inspections.badges.valid || inspections.badges.state === "partial" || !inspections.dailyNotes.readable || inspections.dailyNotes.invalidItems > 0) return { restorable: false, error: "backupVersion 2の従来データ部分を安全に復元できません。" };
    }
    const saves = mainState.entries.filter((entry) => entry.type === "save");
    const spends = mainState.entries.filter((entry) => entry.type === "spend");
    const notices = [];
    if (!validMetadata(backup.exportedAt) || typeof backup.appVersion !== "string" || !backup.appVersion.trim()) {
      notices.push(warning("info", "作成日時またはアプリバージョンが記録されていない旧バックアップです。"));
    }
    if (!has.badges) notices.push(warning("notice", "このバックアップにはバッジデータがありません。復元後、記録から再判定します。"));
    else if (!inspections.badges.valid) notices.push(warning("notice", "バッジデータを読み取れないため、この項目は復元されません。"));
    else if (inspections.badges.anomalies) notices.push(warning("notice", `バッジデータの${inspections.badges.anomalies}項目を読み取れません。読み取れた内容だけを復元します。`));
    if (!has.history) notices.push(warning("info", "達成アルバムは含まれていません。データなしとして復元します。"));
    else if (!inspections.history.valid) notices.push(warning("notice", "達成アルバムを読み取れないため、この項目は復元されません。"));
    else if (inspections.history.invalidItems) notices.push(warning("notice", `達成アルバムの${inspections.history.invalidItems}件を読み取れません。検証済みの履歴だけを復元します。`));
    if (!has.goal) notices.push(warning("info", "現在の目標は含まれていません。設定なしとして復元します。"));
    else if (!inspections.goal.valid) notices.push(warning("notice", "現在の目標を読み取れないため、この項目は復元されません。"));
    if (!has.collection) notices.push(warning("notice", "猫図鑑は含まれていません。初期状態として復元します。"));
    else if (!inspections.collection.readable) notices.push(warning("notice", "猫図鑑を読み取れないため、安全な初期状態として復元します。"));
    else if (inspections.collection.repaired) notices.push(warning("notice", "猫図鑑の一部を読み取れません。読み取れた内容を安全な値へ補正して復元します。"));
    if (!has.coins) notices.push(warning("notice", "ねこコインは含まれていません。データなしとして復元します。"));
    else if (!inspections.coins.balanceReadable) notices.push(warning("notice", "ねこコイン残高を読み取れません。安全な初期値へ補正して復元します。"));
    if (!has.dailyNotes) notices.push(warning("info", "ひとこと日記は含まれていません。データなしとして復元します。"));
    else if (inspections.dailyNotes.invalidItems) notices.push(warning("notice", `ひとこと日記の${inspections.dailyNotes.invalidItems}件を読み取れません。検証済みの日記だけを復元します。`));
    if (backup.backupVersion === 2 && !has.catLifeEvents) notices.push(warning("notice", "このバックアップには猫たちのできごと履歴が含まれていません。復元すると現在のできごと履歴は引き継がれず、次回起動時に未開始状態から安全に始まります。"));
    if (has.catLifeFinancial) notices.push(warning("info", "猫たちの資産変動の記録は、暮らし・できごとの履歴と一緒に復元します。"));
    if (backup.backupVersion === 2) notices.push(warning("info", has.catLifeFinancialActivation && inspections.catLifeFinancialActivation.state?.enabled === true ? "猫たちのお金の開始設定も復元します。" : "猫たちのお金は開始前の状態で復元します。"));
    if (backup.backupVersion === 2) notices.push(warning("info", has.catLifeGoalProgressionActivation && inspections.catLifeGoalProgressionActivation.state?.enabled === true ? "猫たちの貯金の歩みも復元します。" : "猫たちの貯金の歩みは開始前の状態で復元します。"));

    const unknownRoot = Object.keys(backup).filter((key) => !ROOT_FIELDS.has(key));
    const unknownData = Object.keys(data).filter((key) => !DATA_FIELDS.has(key));
    if (unknownRoot.length + unknownData.length > 0) notices.push(warning("info", `未対応の保存項目が${unknownRoot.length + unknownData.length}件あります。これらは復元されません。`));
    notices.push(warning("notice", "現在の記録・設定・対応データは、このバックアップの内容に置き換わります。"));

    return {
      restorable: true,
      backup,
      mainState,
      fileName: String(fileName || "記録なし"),
      metadata: {
        exportedAt: metadataDate(backup.exportedAt),
        appVersion: versionText(backup.appVersion),
        backupVersion: String(backup.backupVersion),
      },
      summary: {
        saveCount: saves.length,
        spendCount: spends.length,
        saveTotal: saves.reduce((total, entry) => total + entry.amount, 0),
      },
      has,
      inspections,
      notices,
    };
  }

  function validMetadata(value) {
    return typeof value === "string" && Number.isFinite(Date.parse(value));
  }

  function addRow(host, label, value, stateText = "") {
    const row = document.createElement("div");
    row.className = "restore-preview-row";
    const term = document.createElement("dt");
    term.textContent = label;
    const detail = document.createElement("dd");
    const main = document.createElement("strong");
    main.textContent = value;
    detail.append(main);
    if (stateText) {
      const state = document.createElement("small");
      state.textContent = stateText;
      detail.append(state);
    }
    row.append(term, detail);
    host.append(row);
  }

  function goalValue(item) {
    if (!candidate.has.goal || item.state === "none") return ["設定なし", "データなし"];
    if (!item.valid) return ["読み取れません", "この項目は復元されません"];
    return [item.data.itemName, "復元できます"];
  }

  function historyValue(item) {
    if (!candidate.has.history) return ["データなし", "0件として復元"];
    if (!item.valid) return ["読み取れません", "この項目は復元されません"];
    return [`${item.count}件`, item.state === "partial" ? "一部を読み取れません" : "復元できます"];
  }

  function badgeValue(item) {
    if (!candidate.has.badges) return ["復元後に記録から再判定", "旧形式"];
    if (item.state === "none") return ["データなし", "復元後に記録から再判定"];
    if (!item.valid) return ["読み取れません", "この項目は復元されません"];
    return [`${item.earnedCount} / ${item.total}獲得`, item.state === "partial" ? "一部を読み取れません" : "復元できます"];
  }

  function collectionValue(item) {
    if (!candidate.has.collection) return ["データなし", "初期状態として復元"];
    if (!item.readable) return ["読み取れません", "安全な初期状態として復元"];
    return [`${item.obtained} / ${item.total}匹`, item.state === "partial" ? "一部を読み取れません" : "復元できます"];
  }

  function coinValue(item) {
    if (!candidate.has.coins) return ["データなし", "初期状態として復元"];
    if (!item.balanceReadable) return ["読み取れません", "安全な初期値へ補正"];
    return [`${item.balance}枚`, "復元できます"];
  }

  function dailyNoteValue(item) {
    if (!candidate.has.dailyNotes) return ["データなし", "日記なしとして復元"];
    return [`${item.noteCount}件`, item.invalidItems ? "一部を読み取れません" : "復元できます"];
  }

  function eventHistoryValue() {
    if (!candidate.has.catLifeEvents) return ["データなし", "次回起動時に未開始状態から開始"];
    const state = candidate.inspections.catLifeEvents.state;
    return [`${state?.history?.length || 0}件`, "復元できます"];
  }

  function renderCandidate() {
    const meta = $("#restorePreviewMeta");
    const items = $("#restorePreviewItems");
    const warnings = $("#restorePreviewWarnings");
    meta.replaceChildren();
    items.replaceChildren();
    warnings.replaceChildren();
    addRow(meta, "ファイル名", candidate.fileName);
    addRow(meta, "作成日時", candidate.metadata.exportedAt);
    addRow(meta, "アプリバージョン", candidate.metadata.appVersion);
    addRow(meta, "バックアップ形式", `v${candidate.metadata.backupVersion}`);
    addRow(items, "貯金記録", `${candidate.summary.saveCount}件`, "復元できます");
    addRow(items, "出費記録", `${candidate.summary.spendCount}件`, "復元できます");
    addRow(items, "累計貯金額", `${candidate.summary.saveTotal.toLocaleString("ja-JP")}円`, "出費は減算しません");
    addRow(items, "現在の目標", ...goalValue(candidate.inspections.goal));
    addRow(items, "達成アルバム", ...historyValue(candidate.inspections.history));
    addRow(items, "実績・バッジ", ...badgeValue(candidate.inspections.badges));
    addRow(items, "猫図鑑", ...collectionValue(candidate.inspections.collection));
    addRow(items, "ねこコイン", ...coinValue(candidate.inspections.coins));
    addRow(items, "ひとこと日記", ...dailyNoteValue(candidate.inspections.dailyNotes));
    if (candidate.backup.backupVersion === 2) addRow(items, "猫たちのできごと", ...eventHistoryValue());
    candidate.notices.forEach((notice) => {
      const item = document.createElement("p");
      item.className = `restore-preview-notice is-${notice.level}`;
      const label = document.createElement("strong");
      label.textContent = notice.level === "error" ? "復元不可" : notice.level === "notice" ? "注意" : "情報";
      const text = document.createElement("span");
      text.textContent = notice.message;
      item.append(label, text);
      warnings.append(item);
    });
    $("#confirmRestorePreview").disabled = !candidate.restorable;
    $("#restorePreviewStatus").textContent = "内容を確認してから復元してください。";
  }

  function showReadError(message) {
    const host = $("#restoreReadError");
    host.textContent = message;
    host.hidden = false;
  }

  function clearReadError() {
    const host = $("#restoreReadError");
    host.textContent = "";
    host.hidden = true;
  }

  function clearCandidate({ focus = true } = {}) {
    candidate = null;
    restoring = false;
    const input = $("#backupFile");
    if (input) input.value = "";
    const dialog = $("#restorePreviewDialog");
    if (dialog?.open) dialog.close();
    $("#confirmRestorePreview").disabled = false;
    $("#restorePreviewStatus").textContent = "";
    if (focus) window.setTimeout(() => $("#importBackup")?.focus(), 0);
  }

  async function selectFile(file) {
    candidate = null;
    clearReadError();
    if (!file) return;
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      showReadError("バックアップを読み取れませんでした。JSONファイルが壊れているか、対応していない形式です。");
      $("#backupFile").value = "";
      return;
    }
    let catLifeInspection = null;
    if (parsed?.backupVersion === 2) {
      try { catLifeInspection = await options.inspectCatLife?.(parsed); }
      catch { catLifeInspection = { valid: false }; }
    }
    const analyzed = analyzeBackup(parsed, file.name, catLifeInspection);
    if (!analyzed.restorable) {
      showReadError(`バックアップを復元できません。${analyzed.error}`);
      $("#backupFile").value = "";
      return;
    }
    try {
      analyzed.restoreBaseline = await options.captureBaseline();
    } catch (error) {
      showReadError(error?.message || "現在の保存状態を確認できません。再読み込み後にお試しください。");
      $("#backupFile").value = "";
      return;
    }
    candidate = analyzed;
    renderCandidate();
    const dialog = $("#restorePreviewDialog");
    dialog.showModal();
    window.setTimeout(() => $("#cancelRestorePreview")?.focus(), 0);
  }

  async function confirmRestore() {
    if (!candidate || restoring || !candidate.restorable) return;
    restoring = true;
    const button = $("#confirmRestorePreview");
    const status = $("#restorePreviewStatus");
    button.disabled = true;
    status.textContent = "復元しています。しばらくお待ちください。";
    let result;
    try {
      result = await options.applyCandidate(candidate);
    } catch (error) {
      result = { ok: false, rollbackOk: false, message: error?.message || "復元処理に失敗しました。" };
    }
    if (!result?.ok) {
      restoring = false;
      button.disabled = result?.baselineConflict === true;
      status.textContent = result?.preflightBlocked === true
        ? result.message
        : result?.rollbackOk === false
        ? "復元に失敗し、元データの復旧も完了できませんでした。アプリを閉じずにバックアップを書き出してください。"
        : `復元に失敗しました。現在のデータは元の状態へ戻しました。${result?.message || ""}`;
      status.focus();
      return;
    }
    clearCandidate({ focus: false });
    options.onRestored?.(result);
    window.setTimeout(() => $("#importBackup")?.focus(), 0);
  }

  function trapFocus(event) {
    if (event.key !== "Tab") return;
    const dialog = $("#restorePreviewDialog");
    const focusables = [...dialog.querySelectorAll("button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex='-1'])")];
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  function setup(nextOptions) {
    options = nextOptions;
    $("#importBackup").addEventListener("click", () => $("#backupFile").click());
    $("#backupFile").addEventListener("change", (event) => selectFile(event.target.files?.[0]));
    $("#cancelRestorePreview").addEventListener("click", () => clearCandidate());
    $("#confirmRestorePreview").addEventListener("click", confirmRestore);
    const dialog = $("#restorePreviewDialog");
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); if (!restoring) clearCandidate(); });
    dialog.addEventListener("click", (event) => { if (event.target === dialog && !restoring) clearCandidate(); });
    dialog.addEventListener("keydown", trapFocus);
  }

  window.ChokinRestorePreview = Object.freeze({ setup, analyzeBackup, inspectStoredCatLifeForV1Restore, preflightBackupV1Restore, V1_CAT_LIFE_BLOCKED_MESSAGE });
})();
