(() => {
  'use strict';
  const KEY = 'chokin-event-app.v0.1';
  const RECOVERY_KEY = `${KEY}.recovery`;
  const APP_VERSION = '1.0';
  const BACKUP_VERSION = 1;
  const CAT_LIFE_BACKUP_VERSION = 2;
  const CAT_LIFE_STORAGE_KEY = 'chokin-event-app.catLife.v1';
  const CAT_LIFE_EVENTS_STORAGE_KEY = 'chokin-event-app.catLifeEvents.v1';
  const CAT_LIFE_FINANCIAL_STORAGE_KEY = 'chokin-event-app.catLifeFinancial.v1';
  const CAT_LIFE_FINANCIAL_ACTIVATION_KEY = 'chokin-event-app.catLifeFinancialActivation.v1';
  const CAT_LIFE_GOAL_PROGRESSION_KEY = 'chokin-event-app.catLifeGoalProgression.v1';
  const CAT_LIFE_GOAL_PROGRESSION_ACTIVATION_KEY = 'chokin-event-app.catLifeGoalProgressionActivation.v1';
  const CAT_LIFE_ENABLED = window.ChokinGachaTransaction?.featureFlags?.catLife === true;
  const CAT_LIFE_EVENTS_ENABLED = CAT_LIFE_ENABLED && window.ChokinFeatureFlags?.catLifeEvents === true;
  const CAT_LIFE_FINANCIAL_AVAILABLE = CAT_LIFE_EVENTS_ENABLED && window.ChokinFeatureFlags?.catLifeFinancialAvailable === true;
  const CAT_LIFE_GOAL_PROGRESSION_AVAILABLE = CAT_LIFE_ENABLED && window.ChokinFeatureFlags?.catLifeGoalProgressionAvailable === true;
  const RELEASE_VERSION = window.ChokinRelease?.revision || 'r17';
  let financialRuntimePromise = null;
  let financialModel = null;
  let goalProgressionRuntimePromise = null;
  let goalProgressionModel = null;
  const DEFAULT_QUICK_AMOUNTS = [100, 500, 1000, 3000, 5000];
  const SAVE_RANKS = Object.freeze([
    {key:'choko',min:1,max:49,label:'ちょこっと貯金！',level:0,minCats:1,maxCats:1},
    {key:'nice',min:50,max:99,label:'いい貯金！',level:1,minCats:1,maxCats:1},
    {key:'great',min:100,max:299,label:'GREAT SAVE!',level:2,minCats:1,maxCats:2},
    {key:'super',min:300,max:499,label:'SUPER SAVE!',level:3,minCats:2,maxCats:2},
    {key:'ultra',min:500,max:999,label:'ULTRA SAVE!',level:4,minCats:2,maxCats:3},
    {key:'fever',min:1000,max:Infinity,label:'FEVER SAVE!',level:5,minCats:3,maxCats:3}
  ]);
  const defaults = {version: 1, entries: [], settings: {sound: true, vibration: true, effects: true}, futureSettings: {}, quickAmounts: DEFAULT_QUICK_AMOUNTS};
  let state; let quickAmountsShown; let formMode = 'save'; let deletingEntry = null; let revengeAmount = 0; let quickLocked = false; let gachaLocked = false; let pendingSave = null; let undoTimer = null, undoBusy = false; let amountAnimationToken = 0; let previewActive = false; let capsuleGachaSession = null; let celebrationReturnFocus = null; let collectionFilter = 'all'; const calendarNow = new Date(); let calendarYear = calendarNow.getFullYear(); let calendarMonth = calendarNow.getMonth();
  let catLifeRuntimePromise = null;
  let catLifeViewModulePromise = null;
  let catLifeEventsRuntimePromise = null;
  let catLifeViewer = null;
  let backupV2RuntimePromise = null;
  let catLifeActivationDeferred = false;
  let catLifeActivationBusy = false;
  let financialActivationDeferred = false;
  let financialActivationBusy = false;
  let goalProgressionActivationDeferred = false;
  let goalProgressionActivationBusy = false;
  const $ = s => document.querySelector(s);
  const yen = n => `¥${Number(n || 0).toLocaleString('ja-JP')}`;
  const coinIcon = (kind='cat') => window.ChokinVisualAssets?.coinMarkup(kind) || '🪙';
  const pawFallback = className => window.ChokinVisualAssets?.pawMarkup?.(className) || `<span class="${className}" aria-hidden="true"></span>`;
  const saveRankFor = amount => SAVE_RANKS.find(rank=>amount>=rank.min&&amount<=rank.max)||SAVE_RANKS[0];
  const categoryNames = {regret:'後悔散財', necessary:'必要経費', best:'最高の散財'};
  const CALENDAR_PAW_SVG = '<svg class="calendar-paw-svg" viewBox="0 0 32 30" aria-hidden="true" focusable="false"><g fill="currentColor" stroke="#111832" stroke-width="2.1"><ellipse cx="7" cy="9" rx="3.2" ry="4.1"/><ellipse cx="13" cy="5.8" rx="3.1" ry="4"/><ellipse cx="19" cy="5.8" rx="3.1" ry="4"/><ellipse cx="25" cy="9" rx="3.2" ry="4.1"/><path d="M8.2 20.2c0-4.7 3.4-8 7.8-8s7.8 3.3 7.8 8c0 4.3-3.4 7.1-7.8 7.1s-7.8-2.8-7.8-7.1Z"/></g></svg>';
  const CALENDAR_DETAIL_ICONS = {
    save: CALENDAR_PAW_SVG,
    necessary:'<svg viewBox="0 0 28 28" aria-hidden="true" focusable="false"><path d="M7 3h14v22l-3-2-2 2-2-2-2 2-2-2-3 2V3Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 9h8M10 13h8M10 17h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    regret:'<svg viewBox="0 0 28 28" aria-hidden="true" focusable="false"><path d="M14 24 5.8 16C1 11.2 4.2 4 10.1 5.3c1.8.4 3 1.7 3.9 3 1-1.3 2.2-2.6 4-3C23.8 4 27 11.2 22.2 16L14 24Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15.5 8-3 5 3 2-3 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    best:'<svg viewBox="0 0 28 28" aria-hidden="true" focusable="false"><path d="m14 3 3.1 6.6 7.2.9-5.2 5 1.4 7.1-6.5-3.5-6.5 3.5 1.4-7.1-5.2-5 7.2-.9L14 3Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
  };
  const saveState = () => localStorage.setItem(KEY, JSON.stringify(state));
  const validEntry = entry => entry && typeof entry.id === 'string' && (entry.type === 'save' || entry.type === 'spend') && Number.isInteger(entry.amount) && entry.amount > 0 && typeof entry.createdAt === 'string' && (entry.type === 'save' ? entry.category === null : ['regret','necessary','best'].includes(entry.category)) && typeof entry.memo === 'string';
  const validQuickAmounts = values => Array.isArray(values) && values.length === 5 && values.every(value => Number.isInteger(value) && value > 0);
  const gachaStorageMessage = '保存に失敗したため、ガチャ結果は確定していません。再読み込み後にもう一度お試しください。';
  const gachaRecoveryMessage = 'ガチャの保存状態を確認しています。ガチャは一時的に利用できませんが、ほかの機能はそのまま使えます。';
  function ensureGachaStorageReady(){return window.ChokinGachaTransaction?.ensureReady?.()===true;}
  function loadCatLifeRuntime(){if(!CAT_LIFE_ENABLED)return Promise.resolve(null);if(!catLifeRuntimePromise)catLifeRuntimePromise=import('./cat-life-runtime.js?v=2').then(()=>window.ChokinCatLifeRuntimeLoader?.load?.()).then(runtime=>{if(!runtime)throw new Error('猫生活runtimeを準備できませんでした。');return runtime;}).catch(error=>{catLifeRuntimePromise=null;throw error;});return catLifeRuntimePromise;}
  function loadCatLifeViewModule(){if(!CAT_LIFE_ENABLED)return Promise.resolve(null);if(!catLifeViewModulePromise)catLifeViewModulePromise=import('./cat-life-view.js?v=5').then(()=>window.ChokinCatLifeView).then(module=>{if(!module)throw new Error('猫たちの暮らし画面を準備できませんでした。');return module;}).catch(error=>{catLifeViewModulePromise=null;throw error;});return catLifeViewModulePromise;}
  function loadCatLifeEventsRuntime(){if(!CAT_LIFE_EVENTS_ENABLED)return Promise.resolve(null);if(!catLifeEventsRuntimePromise)catLifeEventsRuntimePromise=import('./cat-life-events.js?v=2').then(()=>window.ChokinCatLifeEvents?.createRuntime?.()).then(runtime=>{if(!runtime)throw new Error('猫たちのできごとruntimeを準備できませんでした。');return runtime;}).catch(error=>{catLifeEventsRuntimePromise=null;throw error;});return catLifeEventsRuntimePromise;}
  function loadBackupV2Runtime(){if(!CAT_LIFE_ENABLED)return Promise.resolve(null);if(!backupV2RuntimePromise)backupV2RuntimePromise=import('./backup-v2.js?v=5').then(()=>window.ChokinBackupV2).then(runtime=>{if(!runtime)throw new Error('backupVersion 2 runtimeを準備できませんでした。');return runtime;}).catch(error=>{backupV2RuntimePromise=null;throw error;});return backupV2RuntimePromise;}
  async function loadFinancialRuntime() {
    if(!CAT_LIFE_ENABLED)return null;
    if(!financialRuntimePromise)financialRuntimePromise=Promise.all([
      loadCatLifeRuntime(),loadCatLifeEventsRuntime(),
      import('./cat-life-financial.js?v=1'),import('./cat-life-financial-transaction.js?v=4'),import('./cat-life-financial-runtime.js?v=2')
    ]).then(([lifeRuntime,eventRuntime])=>{
      financialModel=window.ChokinCatLifeFinancial.createModel({life:window.ChokinCatLife,events:window.ChokinCatLifeEvents,runtime:window.ChokinCatLifeRuntimeLoader});
      return window.ChokinCatLifeFinancialRuntime.create({storage:localStorage,lifeRuntime,eventRuntime,model:financialModel,transactions:window.ChokinCatLifeFinancialTransaction,events:window.ChokinCatLifeEvents,financialKey:CAT_LIFE_FINANCIAL_STORAGE_KEY});
    }).catch(error=>{financialRuntimePromise=null;throw error;});
    return financialRuntimePromise;
  }
  async function loadGoalProgressionRuntime() {
    if(!CAT_LIFE_ENABLED)return null;
    if(!goalProgressionRuntimePromise)goalProgressionRuntimePromise=Promise.all([
      loadCatLifeRuntime(),loadFinancialRuntime(),
      import('./cat-life-goal-progression.js?v=1'),import('./cat-life-goal-progression-runtime.js?v=2')
    ]).then(([lifeRuntime])=>{
      const progression=window.ChokinCatLifeGoalProgression;
      goalProgressionModel=progression.createModel({life:window.ChokinCatLife,catWorld:lifeRuntime.catWorld});
      return window.ChokinCatLifeGoalProgressionRuntime.create({storage:localStorage,lifeRuntime,model:goalProgressionModel,progression,transactions:window.ChokinCatLifeFinancialTransaction});
    }).catch(error=>{goalProgressionRuntimePromise=null;throw error;});
    return goalProgressionRuntimePromise;
  }
  function financialActivationLoad(){return window.ChokinCatLifeFinancialActivation?.load(localStorage)||{status:'storage_error',state:null};}
  function currentMainForLife(){const raw=localStorage.getItem(KEY);if(raw===null)return {entries:structuredClone(state.entries)};const main=normalizeMainBackupData(JSON.parse(raw));if(!main)throw new Error('保存状態を確認できません。');return {entries:main.entries};}
  function currentCollection(){const raw=localStorage.getItem(window.ChokinCollection.key);return raw===null?window.ChokinCollection.exportData():JSON.parse(raw);}
  async function runCatLifeOperation(callback,{recover=false,financial:financialOperation=false,requireCleanGacha=false}={}) {
    const [financial,progression]=await Promise.all([loadFinancialRuntime(),loadGoalProgressionRuntime()]);
    return window.ChokinCatLifeCoordination.run(()=>{
      if(recover&&financial?.pending()){
        const gacha=window.ChokinGachaTransaction.inspect();
        if(gacha.journalPresent||gacha.legacyPresent)throw new Error('複数の未完了保存があります。データを保持して停止しました。');
        financial.recover();
      }
      if(financial?.pending())throw new Error('未完了の猫の暮らし保存があります。再読み込みしてください。');
      if(recover&&progression?.pending())progression.recover();
      if(progression?.pending())throw new Error('未完了の猫の貯金保存があります。再読み込みしてください。');
      if(!(requireCleanGacha?window.ChokinGachaTransaction.isReady():ensureGachaStorageReady()))throw new Error(gachaRecoveryMessage);
      return callback(financial,progression);
    },{recovery:recover,financial:financialOperation});
  }
  async function readCatLifeSnapshot() {
    const [runtime,financial,progression]=await Promise.all([loadCatLifeRuntime(),loadFinancialRuntime(),loadGoalProgressionRuntime()]);
    return window.ChokinCatLifeCoordination.run(()=>{
      const gacha=window.ChokinGachaTransaction.inspect();
      if(gacha.journalPresent||gacha.legacyPresent)throw new Error(gachaRecoveryMessage);
      return {runtime,loaded:runtime.loadRoot(new Date().toISOString()),collectionData:currentCollection(),eventLoadResult:financial.loadEvents(),progressionLoadResult:progression.loadState(),progressionActivationResult:progression.loadActivation()};
    });
  }
  async function processDailyCatLifeEvent(timestamp=new Date()){
    if(!CAT_LIFE_EVENTS_ENABLED)return {status:'disabled',committed:false,event:null};
    const before=financialActivationLoad(),financial=CAT_LIFE_FINANCIAL_AVAILABLE&&before.status==='ok'&&before.state.enabled===true;
    try{return await runCatLifeOperation(runtime=>{
      const activation=financialActivationLoad();
      if(!['empty','ok'].includes(activation.status))return {status:'financial_activation_safe_stop',committed:false,event:null};
      const enabled=CAT_LIFE_FINANCIAL_AVAILABLE&&activation.state.enabled===true;
      return runtime.processDay({enabled,activationDayKey:enabled?activation.state.activatedDayKey:null,timestamp,collectionData:currentCollection(),mainState:currentMainForLife()});
    },{recover:true,financial});}
    catch(error){console.warn('猫たちのできごとの日次処理を安全に停止しました。',error);return {status:'runtime_error',committed:false,event:null};}
  }
  async function processGoalProgression(timestamp=new Date()){
    if(!CAT_LIFE_GOAL_PROGRESSION_AVAILABLE)return {status:'disabled',committed:false};
    try{const result=await runCatLifeOperation((financial,progression)=>{
      const financialActivation=financialActivationLoad();
      if(financialActivation.status!=='ok'||financialActivation.state.enabled!==true)return {status:'financial_not_activated',committed:false};
      if(!progression?.isEnabled())return {status:'not_activated',committed:false};
      return progression.settle({timestamp});
    },{recover:true,financial:true});showGoalProgressionSettlement(result.settlement);return result;}
    catch(error){console.warn('猫たちの貯金の週次処理を安全に停止しました。',error);return {status:'runtime_error',committed:false};}
  }
  const sameSavedValue = (left,right) => JSON.stringify(left)===JSON.stringify(right);
  const mainConflict = '別の画面で保存内容が変わりました。再読み込みして内容を確認してください。';
  const mainLockUnavailable = 'この環境では安全に保存できません。対応しているブラウザで開いてください。';
  function applyMainIntent(live,intent){
    switch(intent.type){
      case 'add': {
        const matching=live.entries.filter(entry=>entry.id===intent.entry.id);
        if(!matching.length)return {...live,entries:[intent.entry,...live.entries]};
        if(matching.length===1&&sameSavedValue(matching[0],intent.entry))return live;
        break;
      }
      case 'delete': {
        const matching=live.entries.filter(entry=>entry.id===intent.expected.id);
        if(!matching.length)return live;
        if(matching.length===1&&sameSavedValue(matching[0],intent.expected))return {...live,entries:live.entries.filter(entry=>entry.id!==intent.expected.id)};
        break;
      }
      case 'clear':
        if(sameSavedValue(live.entries,intent.expected))return live.entries.length?{...live,entries:[]}:live;
        break;
      case 'setting':
        if(live.settings[intent.key]===intent.value)return live;
        if(live.settings[intent.key]===intent.expected)return {...live,settings:{...live.settings,[intent.key]:intent.value}};
        break;
      case 'quickAmounts':
        if(sameSavedValue(live.quickAmounts,intent.values))return live;
        if(sameSavedValue(live.quickAmounts,intent.expected))return {...live,quickAmounts:intent.values};
        break;
      default: throw new TypeError('Unknown main save intent');
    }
    throw new Error(mainConflict);
  }
  async function persistMainIntent(intent){
    if(!window.ChokinCatLifeCoordination?.supported)throw new Error(mainLockUnavailable);
    const result=await runCatLifeOperation((financial,progression)=>{
      const raw=localStorage.getItem(KEY), saved=raw===null?structuredClone(defaults):JSON.parse(raw);
      if(!saved||!Array.isArray(saved.entries)||!saved.entries.every(validEntry)||!saved.settings||typeof saved.settings!=='object'||Array.isArray(saved.settings))throw new Error('保存状態を確認できません。現在の記録には上書きしていません。');
      const live={...defaults,...saved,settings:{...defaults.settings,...saved.settings},quickAmounts:validQuickAmounts(saved.quickAmounts)?saved.quickAmounts:[...DEFAULT_QUICK_AMOUNTS]};
      const next=applyMainIntent(live,intent);
      if(next===live){state=live;return {committed:false};}

      const activation=financialActivationLoad();
      const progressionEnabled=CAT_LIFE_GOAL_PROGRESSION_AVAILABLE&&activation.status==='ok'&&activation.state.enabled===true&&progression?.isEnabled();
      const metadata=intent.type==='setting'||intent.type==='quickAmounts';
      const timestamp=new Date();
      if(progressionEnabled&&!metadata){
        const committed=progression.commitMain({afterMain:next,timestamp});
        if(committed.committed!==true)throw new Error('猫たちの貯金と記録を同時に保存できませんでした。再読み込み後に記録を確認してください。');
        state=committed.mainState;
        return committed;
      }
      let expectedRaw=raw;
      if(progressionEnabled){
        const settled=progression.settle({timestamp});
        if(settled.pending||settled.safeStop)throw new Error('猫たちの貯金を確認できませんでした。');
        // A settlement can reserialize the original main without changing it.
        if(settled.committed)expectedRaw=JSON.stringify(saved);
      }
      if(localStorage.getItem(KEY)!==expectedRaw)throw new Error(mainConflict);
      const nextRaw=JSON.stringify(next);
      localStorage.setItem(KEY,nextRaw);
      if(localStorage.getItem(KEY)!==nextRaw)throw new Error('保存結果を確認できません。再読み込み後に記録を確認してください。');
      state=next;
      return {committed:true};
    },{recover:true,financial:true});
    showGoalProgressionSettlement(result.settlement);
    return result.committed;
  }
  function reportMainSaveFailure(error,fallback){
    if(error.message===mainConflict||error.message===mainLockUnavailable)alert(error.message);
    else{console.warn('保存結果を確認できませんでした。',error);alert(fallback+'。再読み込み後に記録を確認してください。');}
  }
  async function activateOwnedLegacyCatLife(timestamp=new Date().toISOString()){
    if(!CAT_LIFE_ENABLED)return {status:'disabled',committed:false,created:[]};
    const runtime=await loadCatLifeRuntime();
    return runCatLifeOperation(()=>runtime.activateLegacy({collectionData:currentCollection(),mainState:currentMainForLife(),timestamp}));
  }
  const CAT_LIFE_ACTIVATION_FAILURE = '猫たちの暮らしを開始できませんでした。現在のデータは変更されていません。';
  function setCatLifeActivationStatus(message='',failed=false){const status=$('#catLifeActivationStatus');if(!status)return;status.textContent=message;status.classList.toggle('is-error',failed);}
  function setCatLifeActivationBusy(busy){catLifeActivationBusy=busy;['#startCatLife','#deferCatLife'].forEach(selector=>{const button=$(selector);if(button)button.disabled=busy;});}
  function hideCatLifeActivation(){const panel=$('#catLifeActivation');if(panel)panel.hidden=true;}
  async function inspectCatLifeActivation(timestamp=new Date().toISOString()){
    const panel=$('#catLifeActivation');
    if(!panel||!CAT_LIFE_ENABLED||catLifeActivationDeferred){hideCatLifeActivation();return {status:CAT_LIFE_ENABLED?'deferred':'disabled',missing:[]};}
    const collectionData=window.ChokinCollection.exportData(),records=collectionData?.cats&&typeof collectionData.cats==='object'?collectionData.cats:{},ownedIds=Object.entries(records).filter(([,record])=>record?.obtained===true).map(([catId])=>catId);
    if(!ownedIds.length){hideCatLifeActivation();return {status:'unowned',missing:[]};}
    try{
      const runtime=await loadCatLifeRuntime(),loaded=runtime.loadRoot(timestamp);
      if(!loaded.root){hideCatLifeActivation();return {status:'blocked',reason:loaded.status,missing:[]};}
      const knownIds=new Set(runtime.catWorld.cats.map(cat=>cat.id)),missing=ownedIds.filter(catId=>knownIds.has(catId)&&!loaded.root.cats[catId]);
      panel.hidden=missing.length===0;
      setCatLifeActivationStatus();
      return {status:missing.length?'eligible':'complete',missing};
    }catch(error){console.warn('猫たちの暮らしの開始条件を確認できませんでした。',error);hideCatLifeActivation();return {status:'blocked',reason:'runtime_error',missing:[]};}
  }
  function showCatLifeActivationSuccess(count){const toast=document.createElement('div');toast.className='cat-life-activation-toast';toast.setAttribute('role','status');toast.textContent=count>0?`${count}匹の猫たちの暮らしが始まりました。`:'猫たちの暮らしが始まりました。';document.body.append(toast);setTimeout(()=>toast.remove(),4200);}
  async function startCatLifeActivation(){
    if(catLifeActivationBusy)return;
    setCatLifeActivationBusy(true);setCatLifeActivationStatus();
    try{
      const result=await activateOwnedLegacyCatLife();
      if(result.committed===true){hideCatLifeActivation();showCatLifeActivationSuccess(result.created.length);void processDailyCatLifeEvent();return result;}
      if(result.status==='unchanged'){hideCatLifeActivation();return result;}
      console.warn('猫たちの暮らしを開始できませんでした。',result);setCatLifeActivationStatus(CAT_LIFE_ACTIVATION_FAILURE,true);return result;
    }catch(error){console.error('猫たちの暮らしを開始できませんでした。',error);setCatLifeActivationStatus(CAT_LIFE_ACTIVATION_FAILURE,true);return {status:'failed',committed:false,created:[],error};}
    finally{setCatLifeActivationBusy(false);}
  }
  function setupCatLifeActivation(){
    const panel=$('#catLifeActivation'),start=$('#startCatLife'),defer=$('#deferCatLife');
    if(!panel||!start||!defer)return;
    start.addEventListener('click',startCatLifeActivation);
    defer.addEventListener('click',()=>{if(catLifeActivationBusy)return;catLifeActivationDeferred=true;hideCatLifeActivation();});
    panel.addEventListener('keydown',event=>{if(event.key==='Escape'&&!catLifeActivationBusy){event.preventDefault();catLifeActivationDeferred=true;hideCatLifeActivation();}});
  }
  function setupCatLifeViewer(){
    const entry=$('#homeCatLifeView');
    if(!entry)return;
    if(!CAT_LIFE_ENABLED){entry.hidden=true;return;}
    entry.hidden=false;
    entry.addEventListener('click',async()=>{
      const status=$('#catLifeViewStatus');
      navigate('cat-life-view');
      if(status){status.textContent='猫たちの暮らしを読み込んでいます。';status.classList.remove('is-error');}
      try{
        const module=await loadCatLifeViewModule();
        if(!catLifeViewer)catLifeViewer=module.setup({screen:$('#cat-life-view'),list:$('#catLifeViewList'),detail:$('#catLifeViewDetail'),status:$('#catLifeViewStatus'),detailBack:$('#catLifeDetailBack'),loadRuntime:loadCatLifeRuntime,loadEvents:CAT_LIFE_EVENTS_ENABLED?loadCatLifeEventsRuntime:null,getCollection:()=>window.ChokinCollection.exportData(),getCatalog:()=>window.ChokinCats.all,readSnapshot:readCatLifeSnapshot,navigate});
        await catLifeViewer.open();
        refreshFinancialActivation();
        await refreshGoalProgressionActivation();
      }catch(error){console.error('猫たちの暮らしを表示できませんでした。',error);if(status){status.textContent='猫たちの暮らしを読み込めませんでした。現在のデータは変更されていません。';status.classList.add('is-error');}}
    });
  }
  function setFinancialActivationBusy(busy){financialActivationBusy=busy;['#startCatLifeFinancial','#deferCatLifeFinancial'].forEach(selector=>{const button=$(selector);if(button)button.disabled=busy;});}
  function setFinancialActivationStatus(message='',failed=false){const status=$('#catLifeFinancialActivationStatus');if(!status)return;status.textContent=message;status.classList.toggle('is-error',failed);}
  function refreshFinancialActivation(){
    const panel=$('#catLifeFinancialActivation');
    if(!panel)return {status:'missing'};
    if(!CAT_LIFE_FINANCIAL_AVAILABLE||financialActivationDeferred){panel.hidden=true;return {status:CAT_LIFE_FINANCIAL_AVAILABLE?'deferred':'unavailable'};}
    const loaded=financialActivationLoad();
    if(loaded.status==='ok'&&loaded.state.enabled===true){panel.hidden=true;return {status:'enabled',state:loaded.state};}
    panel.hidden=false;
    const safe=['empty','ok'].includes(loaded.status);
    setFinancialActivationBusy(!safe);
    setFinancialActivationStatus(safe?'':'開始設定を確認できません。データは変更されていません。',!safe);
    return loaded;
  }
  async function startFinancialActivation(){
    if(financialActivationBusy||!CAT_LIFE_FINANCIAL_AVAILABLE)return;
    setFinancialActivationBusy(true);setFinancialActivationStatus();
    try{
      const result=await runCatLifeOperation(()=>window.ChokinCatLifeFinancialActivation.activate({storage:localStorage,timestamp:new Date()}),{financial:true});
      if(result.committed===true||result.status==='already_enabled'){
        $('#catLifeFinancialActivation').hidden=true;
        const notice=document.createElement('p');notice.className='cat-life-activation-toast';notice.setAttribute('role','status');notice.textContent='猫たちのお金の暮らしを始めました。変化は明日以降のできごとから始まります。';document.body.append(notice);setTimeout(()=>notice.remove(),5200);
        void refreshGoalProgressionActivation();
        void processDailyCatLifeEvent();
        return result;
      }
      setFinancialActivationStatus('猫たちのお金の暮らしを開始できませんでした。データは変更されていません。',true);return result;
    }catch(error){console.error('猫たちのお金の暮らしを開始できませんでした。',error);setFinancialActivationStatus('猫たちのお金の暮らしを開始できませんでした。データは変更されていません。',true);return {status:'failed',committed:false,error};}
    finally{setFinancialActivationBusy(false);}
  }
  function setupFinancialActivation(){
    const panel=$('#catLifeFinancialActivation'),start=$('#startCatLifeFinancial'),defer=$('#deferCatLifeFinancial');
    if(!panel||!start||!defer)return;
    start.addEventListener('click',startFinancialActivation);
    defer.addEventListener('click',()=>{if(financialActivationBusy)return;financialActivationDeferred=true;panel.hidden=true;});
  }
  function setGoalProgressionActivationBusy(busy){goalProgressionActivationBusy=busy;['#startCatLifeGoalProgression','#deferCatLifeGoalProgression'].forEach(selector=>{const button=$(selector);if(button)button.disabled=busy;});}
  function setGoalProgressionActivationStatus(message='',failed=false){const status=$('#catLifeGoalProgressionActivationStatus');if(!status)return;status.textContent=message;status.classList.toggle('is-error',failed);}
  function showGoalProgressionSettlement(settlement){
    const amounts=Array.isArray(settlement?.credits)?settlement.credits.map(item=>item?.amount).filter(amount=>Number.isSafeInteger(amount)&&amount>0):[];
    if(!amounts.length)return;
    const notice=document.createElement('p');notice.className='cat-life-activation-toast';notice.setAttribute('role','status');
    notice.textContent=new Set(amounts).size===1?`貯金にあわせて、1匹につき＋${amounts[0].toLocaleString('ja-JP')}円`:'貯金にあわせて、猫たちの貯金も増えました。';
    document.body.append(notice);setTimeout(()=>notice.remove(),5200);
  }
  async function refreshGoalProgressionActivation(){
    const panel=$('#catLifeGoalProgressionActivation');
    if(!panel)return {status:'missing'};
    if(!CAT_LIFE_GOAL_PROGRESSION_AVAILABLE||goalProgressionActivationDeferred){panel.hidden=true;return {status:CAT_LIFE_GOAL_PROGRESSION_AVAILABLE?'deferred':'unavailable'};}
    try{
      const financial=financialActivationLoad();
      if(financial.status!=='ok'||financial.state.enabled!==true){panel.hidden=true;return {status:'financial_not_activated'};}
      const records=currentCollection()?.cats||{},ownedIds=Object.entries(records).filter(([,record])=>record?.obtained===true).map(([catId])=>catId);
      if(!ownedIds.length){panel.hidden=true;return {status:'unowned'};}
      const runtime=await loadGoalProgressionRuntime(),activation=runtime.loadActivation(),progressionState=runtime.loadState();
      if(activation.status==='ok'&&activation.state.enabled===true&&progressionState.status==='ok'){panel.hidden=true;return {status:'enabled',state:activation.state};}
      const safe=['empty','ok'].includes(activation.status)&&progressionState.status==='empty';
      panel.hidden=false;setGoalProgressionActivationBusy(!safe);setGoalProgressionActivationStatus(safe?'':'開始設定を確認できません。データは変更されていません。',!safe);
      return {status:safe?'eligible':'blocked'};
    }catch(error){panel.hidden=false;setGoalProgressionActivationBusy(true);setGoalProgressionActivationStatus('開始設定を確認できません。データは変更されていません。',true);return {status:'blocked',error};}
  }
  async function startGoalProgressionActivation(){
    if(goalProgressionActivationBusy||!CAT_LIFE_GOAL_PROGRESSION_AVAILABLE)return;
    setGoalProgressionActivationBusy(true);setGoalProgressionActivationStatus();
    try{
      const records=currentCollection()?.cats||{},ownedCatIds=Object.entries(records).filter(([,record])=>record?.obtained===true).map(([catId])=>catId);
      const result=await runCatLifeOperation((financial,progression)=>{
        const activation=financialActivationLoad(),financialEnabled=activation.status==='ok'&&activation.state.enabled===true;
        return progression.activate({timestamp:new Date(),financialEnabled,ownedCatIds});
      },{recover:true,financial:true});
      if(result.committed===true||result.status==='already_enabled'){
        $('#catLifeGoalProgressionActivation').hidden=true;
        const notice=document.createElement('p');notice.className='cat-life-activation-toast';notice.setAttribute('role','status');notice.textContent='猫たちの貯金の歩みを始めました。これからの貯金が次の週から反映されます。';document.body.append(notice);setTimeout(()=>notice.remove(),5200);
        if(catLifeViewer)await catLifeViewer.open();
        return result;
      }
      setGoalProgressionActivationStatus('猫たちの貯金の歩みを開始できませんでした。データは変更されていません。',true);return result;
    }catch(error){console.error('猫たちの貯金の歩みを開始できませんでした。',error);setGoalProgressionActivationStatus('猫たちの貯金の歩みを開始できませんでした。データは変更されていません。',true);return {status:'failed',committed:false,error};}
    finally{setGoalProgressionActivationBusy(false);}
  }
  function setupGoalProgressionActivation(){
    const panel=$('#catLifeGoalProgressionActivation'),start=$('#startCatLifeGoalProgression'),defer=$('#deferCatLifeGoalProgression');
    if(!panel||!start||!defer)return;
    start.addEventListener('click',startGoalProgressionActivation);
    defer.addEventListener('click',()=>{if(goalProgressionActivationBusy)return;goalProgressionActivationDeferred=true;panel.hidden=true;});
  }
  function syncGachaStores(){try{const collectionRaw=localStorage.getItem(window.ChokinCollection.key),coinRaw=localStorage.getItem(window.ChokinCoins.key),collectionOk=window.ChokinCollection.adoptRaw(collectionRaw),coinsOk=window.ChokinCoins.adoptRaw(coinRaw);return collectionOk&&coinsOk;}catch{return false;}}
  function nextRecentRaw(catId){let current=[];try{const parsed=JSON.parse(localStorage.getItem(window.ChokinCats.recentKey)||'[]');if(Array.isArray(parsed))current=parsed.filter(id=>typeof id==='string').slice(0,3);}catch{}return JSON.stringify([catId,...current.filter(id=>id!==catId)].slice(0,3));}
  const backupV1Payload = exportedAt => ({backupVersion: BACKUP_VERSION, exportedAt, appVersion: APP_VERSION, data: {version: state.version, entries: state.entries, settings: state.settings, futureSettings: state.futureSettings || {}, quickAmounts: state.quickAmounts, catCollection: window.ChokinCollection.exportData(), catCoins: window.ChokinCoins.exportData(), savingsGoal: window.ChokinSavingsGoal.exportData(), goalHistory: window.ChokinGoalHistory.exportData(), badgeState: window.ChokinBadges.exportData(), dailyNotes: window.ChokinDailyNotes.exportData()}});
  async function backupPayload() {
    const exportedAt=new Date().toISOString();
    if(!CAT_LIFE_ENABLED)return backupV1Payload(exportedAt);
    const [catLifeRuntime,backupRuntime,eventRuntime]=await Promise.all([loadCatLifeRuntime(),loadBackupV2Runtime(),loadCatLifeEventsRuntime()]);
    return runCatLifeOperation((financial,progression)=>{
      const loaded=catLifeRuntime.loadRoot(exportedAt);
      if(!loaded.root)throw new Error('猫の暮らしデータが壊れているため、バックアップを作成できません。');
      let eventLoaded=eventRuntime.loadState();
      if(eventLoaded.status==='empty'){
        const activation=financialActivationLoad();
        if(!['empty','ok'].includes(activation.status))throw new Error('猫たちのお金の開始設定を確認できません。');
        const enabled=CAT_LIFE_FINANCIAL_AVAILABLE&&activation.state.enabled===true;
        financial.processDay({enabled,activationDayKey:enabled?activation.state.activatedDayKey:null,timestamp:exportedAt,collectionData:currentCollection(),mainState:currentMainForLife()});
        eventLoaded=eventRuntime.loadState();
      }
      if(!['empty','ok'].includes(eventLoaded.status))throw new Error('猫たちのできごと履歴を確認できません。');
      const storedFinancial=financial.loadFinancial();
      if(!['empty','ok'].includes(storedFinancial.status))throw new Error('猫の暮らしの金融記録を確認できません。');
      const v1=backupV1Payload(exportedAt);
      // Capture live stored values, not another tab's stale in-memory module cache.
      const mainRaw=localStorage.getItem(KEY);
      if(mainRaw!==null){const main=normalizeMainBackupData(JSON.parse(mainRaw));if(!main)throw new Error('貯金記録を確認できません。');Object.assign(v1.data,main);}
      const fields={catCollection:window.ChokinCollection.key,catCoins:window.ChokinCoins.key,savingsGoal:window.ChokinSavingsGoal.getStorageKey(),goalHistory:window.ChokinGoalHistory.getStorageKey(),badgeState:window.ChokinBadges.getStorageKey(),dailyNotes:window.ChokinDailyNotes.getStorageKey()};
      Object.entries(fields).forEach(([field,key])=>{const raw=localStorage.getItem(key);if(raw!==null)v1.data[field]=JSON.parse(raw);});
      const activation=financialActivationLoad();
      if(!['empty','ok'].includes(activation.status))throw new Error('猫たちのお金の開始設定を確認できません。');
      const progressionActivation=progression.loadActivation(),progressionState=progression.loadState();
      if(!['empty','ok'].includes(progressionActivation.status)||!['empty','ok'].includes(progressionState.status))throw new Error('猫たちの貯金の保存状態を確認できません。');
      if(progressionActivation.state.enabled===true&&progressionState.status!=='ok')throw new Error('猫たちの貯金の保存状態を確認できません。');
      return backupRuntime.createBackupV2({backupV1:v1,catLifeRoot:loaded.root,validateCatLifeRoot:catLifeRuntime.validateRoot,eventState:eventLoaded.state||undefined,validateEventState:window.ChokinCatLifeEvents.validateState,financialState:storedFinancial.state||undefined,validateFinancialState:financialModel.validateProjectionLink,activationState:activation.state,validateActivationState:window.ChokinCatLifeFinancialActivation.validateState,progressionState:progressionState.state||undefined,validateProgressionState:goalProgressionModel.validateState,progressionActivationState:progressionActivation.state,validateProgressionActivation:window.ChokinCatLifeGoalProgression.validateActivation});
    });
  }
  async function exportBackup() {
    try{
      const payload=await backupPayload(),stamp=payload.exportedAt.replace(/[-:]/g, '').replace('T', '_').slice(0, 13),blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download=`chokin-backup_${stamp}.json`;link.click();URL.revokeObjectURL(url);
    }catch(error){console.error('バックアップを作成できませんでした。',error);alert(error instanceof Error?error.message:'バックアップを作成できませんでした。');}
  }
  function normalizeMainBackupData(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.entries) || !data.entries.every(validEntry) || !data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)) return null;
    return {version:Number.isInteger(data.version)?data.version:1,entries:structuredClone(data.entries),settings:{...defaults.settings,...data.settings},futureSettings:data.futureSettings&&typeof data.futureSettings==='object'&&!Array.isArray(data.futureSettings)?structuredClone(data.futureSettings):{},quickAmounts:validQuickAmounts(data.quickAmounts)?[...data.quickAmounts]:[...DEFAULT_QUICK_AMOUNTS]};
  }
  function restoreStorageKeys(extraKeys=[]) {
    return [KEY,window.ChokinCollection.key,window.ChokinCoins.key,window.ChokinSavingsGoal.getStorageKey(),window.ChokinGoalHistory.getStorageKey(),window.ChokinBadges.getStorageKey(),window.ChokinDailyNotes.getStorageKey(),...extraKeys];
  }
  function readRestoreBaseline(){
    const keys=restoreStorageKeys([CAT_LIFE_STORAGE_KEY,CAT_LIFE_EVENTS_STORAGE_KEY,CAT_LIFE_FINANCIAL_STORAGE_KEY,CAT_LIFE_FINANCIAL_ACTIVATION_KEY,CAT_LIFE_GOAL_PROGRESSION_KEY,CAT_LIFE_GOAL_PROGRESSION_ACTIVATION_KEY]);
    return keys.map(key=>localStorage.getItem(key));
  }
  function captureRestoreBaseline(){
    if(!window.ChokinCatLifeCoordination?.supported)throw new Error(mainLockUnavailable);
    return window.ChokinCatLifeCoordination.run(()=>{
      if(!window.ChokinCatLifeCoordination.canRead())throw new Error('未完了の保存があります。再読み込み後に復元してください。');
      return readRestoreBaseline();
    });
  }
  function captureRestoreSnapshot(extraKeys=[]) {
    return {state:structuredClone(state),collection:window.ChokinCollection.exportData(),coins:window.ChokinCoins.exportData(),goal:window.ChokinSavingsGoal.exportData(),history:window.ChokinGoalHistory.exportData(),badges:window.ChokinBadges.exportData(),dailyNotes:window.ChokinDailyNotes.exportData(),raw:new Map(restoreStorageKeys(extraKeys).map(key=>[key,localStorage.getItem(key)]))};
  }
  function restoreRawSnapshot(snapshot) {
    let restored=true;
    state=structuredClone(snapshot.state);
    const attempts=[()=>window.ChokinCollection.importData(snapshot.collection),()=>window.ChokinCoins.importData(snapshot.coins),()=>window.ChokinSavingsGoal.importData(snapshot.goal),()=>window.ChokinGoalHistory.importData(snapshot.history),()=>window.ChokinBadges.importData(snapshot.badges),()=>window.ChokinDailyNotes.importData(snapshot.dailyNotes)];
    attempts.forEach(attempt=>{try{attempt();}catch{restored=false;}});
    snapshot.raw.forEach((raw,key)=>{try{if(raw===null)localStorage.removeItem(key);else localStorage.setItem(key,raw);}catch{restored=false;}});
    try{render();}catch{restored=false;}
    return restored;
  }
  function verifyRestoredStorage(candidate,catLifeRuntime=null,eventRuntime=null) {
    const main=JSON.parse(localStorage.getItem(KEY)||'null');
    if (!main || JSON.stringify(main.entries)!==JSON.stringify(state.entries) || JSON.stringify(main.settings)!==JSON.stringify(state.settings)) throw new Error('記録または設定を保存できませんでした。');
    const collectionRaw=JSON.parse(localStorage.getItem(window.ChokinCollection.key)||'null'),collection=window.ChokinCollection.exportData();
    if (!collectionRaw || JSON.stringify(collectionRaw.cats)!==JSON.stringify(collection.cats) || collectionRaw.totalCatMedals!==collection.totalCatMedals) throw new Error('猫図鑑を保存できませんでした。');
    const coinsRaw=JSON.parse(localStorage.getItem(window.ChokinCoins.key)||'null'),coins=window.ChokinCoins.exportData();
    if (!coinsRaw || coinsRaw.balance!==coins.balance || coinsRaw.totalEarned!==coins.totalEarned || coinsRaw.totalSpent!==coins.totalSpent) throw new Error('ねこコインを保存できませんでした。');
    const notesRaw=JSON.parse(localStorage.getItem(window.ChokinDailyNotes.getStorageKey())||'null'),notes=window.ChokinDailyNotes.exportData();
    if (!notesRaw || notesRaw.enabled!==notes.enabled || JSON.stringify(notesRaw.notes)!==JSON.stringify(notes.notes) || JSON.stringify(notesRaw.rewardedDates)!==JSON.stringify(notes.rewardedDates)) throw new Error('ひとこと日記を保存できませんでした。');
    if(candidate.backup.backupVersion===CAT_LIFE_BACKUP_VERSION){
      const exactStored=(key,expected)=>{const raw=localStorage.getItem(key);if(expected===null){if(raw!==null)throw new Error('backupVersion 2 restore verification failed');return;}const parsed=JSON.parse(raw||'null');if(JSON.stringify(parsed)!==JSON.stringify(expected))throw new Error('backupVersion 2 restore verification failed');};
      exactStored(KEY,candidate.mainState);
      exactStored(window.ChokinCollection.key,candidate.inspections.collection.data);
      exactStored(window.ChokinCoins.key,candidate.inspections.coins.data);
      exactStored(window.ChokinSavingsGoal.getStorageKey(),candidate.inspections.goal.data);
      exactStored(window.ChokinGoalHistory.getStorageKey(),candidate.inspections.history.data);
      exactStored(window.ChokinBadges.getStorageKey(),candidate.inspections.badges.data);
      exactStored(window.ChokinDailyNotes.getStorageKey(),candidate.inspections.dailyNotes.data);
      const raw=localStorage.getItem(catLifeRuntime.key),parsed=JSON.parse(raw||'null'),checked=catLifeRuntime.validateRoot(parsed);
      if(!checked.valid||JSON.stringify(parsed)!==JSON.stringify(candidate.inspections.catLife.root))throw new Error('猫の暮らしデータを保存できませんでした。');
      if(eventRuntime){const expectedEvents=candidate.has.catLifeEvents?candidate.inspections.catLifeEvents.state:null;exactStored(eventRuntime.key,expectedEvents);}
      exactStored(CAT_LIFE_FINANCIAL_STORAGE_KEY,candidate.has.catLifeFinancial?candidate.inspections.catLifeFinancial.state:null);
      exactStored(CAT_LIFE_FINANCIAL_ACTIVATION_KEY,candidate.has.catLifeFinancialActivation?candidate.inspections.catLifeFinancialActivation.state:null);
      exactStored(CAT_LIFE_GOAL_PROGRESSION_KEY,candidate.has.catLifeGoalProgression?candidate.inspections.catLifeGoalProgression.state:null);
      exactStored(CAT_LIFE_GOAL_PROGRESSION_ACTIVATION_KEY,candidate.has.catLifeGoalProgressionActivation?candidate.inspections.catLifeGoalProgressionActivation.state:null);
    }
  }
  function applyRestoreData(candidate,catLifeRuntime=null,eventRuntime=null) {
    const data=candidate.backup.data;
    state=structuredClone(candidate.mainState);
    window.ChokinCollection.importData(candidate.has.collection?data.catCollection:null);
    if(candidate.has.coins){window.ChokinCoins.importData(data.catCoins);if(candidate.backup.backupVersion===BACKUP_VERSION)window.ChokinCoins.grantWelcome();}else window.ChokinCoins.importData({schemaVersion:1,welcomeCoinGranted:true});
    if(!candidate.has.goal){if(!window.ChokinSavingsGoal.importData(null))throw new Error('現在の目標を復元できませんでした。');}else if(candidate.inspections.goal.valid&&!window.ChokinSavingsGoal.importData(data.savingsGoal))throw new Error('現在の目標を復元できませんでした。');
    if(!candidate.has.history){if(!window.ChokinGoalHistory.importData(null))throw new Error('達成アルバムを復元できませんでした。');}else if(candidate.inspections.history.valid&&!window.ChokinGoalHistory.importData(data.goalHistory))throw new Error('達成アルバムを復元できませんでした。');
    if(!candidate.has.badges){if(!window.ChokinBadges.importData(null))throw new Error('バッジを再判定できませんでした。');}else if(candidate.inspections.badges.valid&&!window.ChokinBadges.importData(data.badgeState))throw new Error('バッジを復元できませんでした。');
    if(!window.ChokinDailyNotes.importData(candidate.has.dailyNotes?candidate.inspections.dailyNotes.data:null))throw new Error('ひとこと日記を復元できませんでした。');
    if(candidate.backup.backupVersion===CAT_LIFE_BACKUP_VERSION){localStorage.setItem(catLifeRuntime.key,JSON.stringify(candidate.inspections.catLife.root));if(eventRuntime){if(candidate.has.catLifeEvents)localStorage.setItem(eventRuntime.key,JSON.stringify(candidate.inspections.catLifeEvents.state));else localStorage.removeItem(eventRuntime.key);}}
    if(candidate.backup.backupVersion===CAT_LIFE_BACKUP_VERSION){if(candidate.has.catLifeFinancial)localStorage.setItem(CAT_LIFE_FINANCIAL_STORAGE_KEY,JSON.stringify(candidate.inspections.catLifeFinancial.state));else localStorage.removeItem(CAT_LIFE_FINANCIAL_STORAGE_KEY);}
    if(candidate.backup.backupVersion===CAT_LIFE_BACKUP_VERSION&&candidate.has.catLifeFinancialActivation)localStorage.setItem(CAT_LIFE_FINANCIAL_ACTIVATION_KEY,JSON.stringify(candidate.inspections.catLifeFinancialActivation.state));else localStorage.removeItem(CAT_LIFE_FINANCIAL_ACTIVATION_KEY);
    if(candidate.backup.backupVersion===CAT_LIFE_BACKUP_VERSION&&candidate.has.catLifeGoalProgression)localStorage.setItem(CAT_LIFE_GOAL_PROGRESSION_KEY,JSON.stringify(candidate.inspections.catLifeGoalProgression.state));else localStorage.removeItem(CAT_LIFE_GOAL_PROGRESSION_KEY);
    if(candidate.backup.backupVersion===CAT_LIFE_BACKUP_VERSION&&candidate.has.catLifeGoalProgressionActivation)localStorage.setItem(CAT_LIFE_GOAL_PROGRESSION_ACTIVATION_KEY,JSON.stringify(candidate.inspections.catLifeGoalProgressionActivation.state));else localStorage.removeItem(CAT_LIFE_GOAL_PROGRESSION_ACTIVATION_KEY);
    saveState();verifyRestoredStorage(candidate,catLifeRuntime,eventRuntime);
  }
  async function inspectCatLifeBackup(backup) {
    if(!CAT_LIFE_ENABLED)return {valid:false,error:'cat_life_disabled'};
    const [catLifeRuntime,backupRuntime,eventRuntime]=await Promise.all([loadCatLifeRuntime(),loadBackupV2Runtime(),CAT_LIFE_EVENTS_ENABLED?loadCatLifeEventsRuntime():Promise.resolve(null)]);
    await loadGoalProgressionRuntime();
    if(window.ChokinCatLifeCoordination.pending())return {valid:false,error:'financial_recovery_required'};
    return backupRuntime.inspectBackupV2(backup,catLifeRuntime.validateRoot,eventRuntime?.loadState?window.ChokinCatLifeEvents.validateState:undefined,financialModel.validateProjectionLink,window.ChokinCatLifeFinancialActivation.validateState,goalProgressionModel.validateState,window.ChokinCatLifeGoalProgression.validateActivation);
  }
  async function applyRestoreCandidate(candidate) {
    let catLifeRuntime,backupRuntime,eventRuntime,progressionRuntime;
    try{
      if(!window.ChokinCatLifeCoordination?.supported)throw new Error(mainLockUnavailable);
      await import('./cat-life-restore.js?v=3');
      [catLifeRuntime,backupRuntime,eventRuntime,progressionRuntime]=await Promise.all([loadCatLifeRuntime(),loadBackupV2Runtime(),loadCatLifeEventsRuntime(),loadGoalProgressionRuntime()]);
      return await runCatLifeOperation(()=>{
        const baseline=readRestoreBaseline();
        if(candidate.restoreBaseline?.length!==baseline.length||!baseline.every((raw,index)=>raw===candidate.restoreBaseline[index]))return {ok:false,rollbackOk:true,preflightBlocked:true,baselineConflict:true,message:'プレビューを開いた後に保存内容が変わりました。いったん閉じ、ファイルを選び直してから復元してください。'};
        const version=candidate.backup.backupVersion;
        if(version===BACKUP_VERSION){
          const preflight=window.ChokinRestorePreview.preflightBackupV1Restore(candidate.backup,localStorage.getItem(CAT_LIFE_STORAGE_KEY),localStorage.getItem(CAT_LIFE_EVENTS_STORAGE_KEY),localStorage.getItem(CAT_LIFE_FINANCIAL_STORAGE_KEY),localStorage.getItem(CAT_LIFE_GOAL_PROGRESSION_KEY));
          if(!preflight.allowed)return {ok:false,rollbackOk:true,preflightBlocked:true,message:preflight.message,status:preflight.status};
        }else{
          const checked=backupRuntime.inspectBackupV2(candidate.backup,catLifeRuntime.validateRoot,window.ChokinCatLifeEvents.validateState,financialModel.validateProjectionLink,window.ChokinCatLifeFinancialActivation.validateState,goalProgressionModel.validateState,window.ChokinCatLifeGoalProgression.validateActivation);
          if(!checked.valid)return {ok:false,rollbackOk:true,preflightBlocked:true,message:'復元データの整合性を確認できません。'};
        }
        const v2=version===CAT_LIFE_BACKUP_VERSION,extraKeys=v2?[catLifeRuntime.key,eventRuntime.key,CAT_LIFE_FINANCIAL_STORAGE_KEY,CAT_LIFE_FINANCIAL_ACTIVATION_KEY,CAT_LIFE_GOAL_PROGRESSION_KEY,CAT_LIFE_GOAL_PROGRESSION_ACTIVATION_KEY]:[CAT_LIFE_FINANCIAL_ACTIVATION_KEY,CAT_LIFE_GOAL_PROGRESSION_KEY,CAT_LIFE_GOAL_PROGRESSION_ACTIVATION_KEY];
        if(v2){
          const restore=window.ChokinCatLifeRestore.create({storage:localStorage,lifeRuntime:catLifeRuntime,events:window.ChokinCatLifeEvents,model:financialModel,transactions:window.ChokinCatLifeFinancialTransaction,activation:window.ChokinCatLifeFinancialActivation,progression:window.ChokinCatLifeGoalProgression,progressionModel:goalProgressionModel});
          const outcome=restore.commitCandidate(candidate);
          if(outcome.pending)restore.recover();
          if(restore.pending()){document.querySelector('main').inert=true;return {ok:false,rollbackOk:false,message:'未完了の復元を保持して停止しました。データを初期化せず再読み込みしてください。'};}
          if(outcome.committed===true)return {ok:true,partial:false,reloadRequired:true};
          if(outcome.committed===null){document.querySelector('main').inert=true;return {ok:false,rollbackOk:true,message:'復元の保存状態を確認しました。再読み込みしてください。'};}
          return {ok:false,rollbackOk:true,message:'復元を確定できませんでした。開始前データを保持しています。'};
        }
        const transaction=backupRuntime.runSynchronous({capture:()=>captureRestoreSnapshot(extraKeys),apply:()=>applyRestoreData(candidate,v2?catLifeRuntime:null,v2?eventRuntime:null),verify:()=>verifyRestoredStorage(candidate,v2?catLifeRuntime:null,v2?eventRuntime:null),rollback:restoreRawSnapshot});
        if(!transaction.ok)return {ok:false,rollbackOk:transaction.rollbackOk,message:transaction.error instanceof Error?transaction.error.message:'復元処理に失敗しました。'};
        return {ok:true,partial:!v2&&(!candidate.inspections.goal.valid||!candidate.inspections.history.valid||!candidate.inspections.badges.valid||candidate.inspections.collection.state==='partial'||candidate.inspections.coins.state==='partial'||candidate.inspections.dailyNotes.invalidItems>0)};
      },{financial:true,requireCleanGacha:true});
    }catch(error){return {ok:false,rollbackOk:true,preflightBlocked:true,message:error instanceof Error?error.message:'復元準備に失敗しました。'};}
  }
  function finishRestore(result) {
    if(result.reloadRequired){alert('バックアップを復元しました。最新の保存状態で再起動します。');location.reload();return;}
    render();
    void inspectCatLifeActivation();
    alert(result.partial?'バックアップを復元しました。読み取れない任意項目は復元していません。':'バックアップを復元しました。');
    window.setTimeout(()=>window.ChokinBadges.evaluate(),0);
  }
  const load = () => {
    const raw = localStorage.getItem(KEY);
    if (raw === null) { state = structuredClone(defaults); return; }
    try {
      const saved = JSON.parse(raw);
      state = {...defaults, ...saved, settings: {...defaults.settings, ...(saved?.settings || {})}, quickAmounts: validQuickAmounts(saved?.quickAmounts) ? saved.quickAmounts : [...DEFAULT_QUICK_AMOUNTS]};
    } catch {
      try { localStorage.setItem(`${RECOVERY_KEY}.${Date.now()}`, raw); } catch {}
      state = structuredClone(defaults);
    }
  };
  const localDate = value => { const date = new Date(value); return Number.isNaN(date.getTime()) ? null : date; };
  const entriesInMonth = (year, month, type = null) => state.entries.filter(entry => { const date = localDate(entry.createdAt); return date && date.getFullYear() === year && date.getMonth() === month && (!type || entry.type === type); });
  const calendarSaves = (year, month) => entriesInMonth(year, month, 'save').filter(entry => Number.isInteger(entry.amount) && entry.amount > 0);
  const calendarRecords = (year, month) => entriesInMonth(year, month).filter(entry => Number.isInteger(entry.amount) && entry.amount > 0 && (entry.type === 'save' || entry.type === 'spend' && ['necessary','regret','best'].includes(entry.category)));
  const calendarTier = amount => amount >= 1000 ? 5 : amount >= 300 ? 4 : amount >= 100 ? 3 : amount >= 50 ? 2 : 1;
  function calendarGroups(year, month) {
    const groups = new Map();
    calendarSaves(year, month).forEach(entry => { const day = localDate(entry.createdAt).getDate(); if (!groups.has(day)) groups.set(day, []); groups.get(day).push(entry); });
    return groups;
  }
  function calendarRecordGroups(year, month) {
    const groups = new Map();
    calendarRecords(year, month).forEach(entry => { const day = localDate(entry.createdAt).getDate(); if (!groups.has(day)) groups.set(day, []); groups.get(day).push(entry); });
    return groups;
  }
  function renderCalendar() {
    const grid = $('#calendarGrid'); if (!grid) return;
    const groups = calendarGroups(calendarYear, calendarMonth), recordGroups = calendarRecordGroups(calendarYear, calendarMonth), entries = [...groups.values()].flat(), firstWeekday = new Date(calendarYear, calendarMonth, 1).getDay(), daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate(), today = new Date();
    $('#calendarMonthLabel').textContent = `${calendarYear}年${calendarMonth + 1}月`;
    const totals = [...groups.values()].map(dayEntries => dayEntries.reduce((sum, entry) => sum + entry.amount, 0));
    $('#calendarMonthTotal').textContent = yen(totals.reduce((sum, amount) => sum + amount, 0));
    $('#calendarSavingDays').textContent = `${groups.size}日`;
    $('#calendarMaxDaily').textContent = yen(totals.length ? Math.max(...totals) : 0);
    $('#calendarEmpty').hidden = entries.length > 0;
    const cells = Array.from({length:firstWeekday}, () => '<span class="calendar-blank" role="gridcell" aria-hidden="true"></span>');
    for (let day = 1; day <= daysInMonth; day++) {
      const dayEntries = groups.get(day) || [], records = recordGroups.get(day) || [], total = dayEntries.reduce((sum, entry) => sum + entry.amount, 0), isToday = calendarYear === today.getFullYear() && calendarMonth === today.getMonth() && day === today.getDate(), noteKey=window.ChokinDailyNotes.dateKeyFromParts(calendarYear,calendarMonth,day),hasNote=window.ChokinDailyNotes.hasNote(noteKey),canWriteNote=window.ChokinDailyNotes.isEnabled()&&noteKey<=window.ChokinDailyNotes.dateKey();
      if (records.length || hasNote || canWriteNote) {
        const saveLabel = dayEntries.length ? `、貯金 ${yen(total)}` : '',noteLabel=hasNote?'、ひとこと日記あり':'';
        cells.push(`<button class="calendar-day${records.length?' has-record':''}${dayEntries.length?` has-save tier-${calendarTier(total)}`:''}${isToday?' is-today':''}" type="button" role="gridcell" data-calendar-day="${day}" aria-label="${calendarYear}年${calendarMonth + 1}月${day}日${saveLabel}${records.length?`、記録${records.length}件`:''}${noteLabel}、詳細を開く"><time datetime="${noteKey}">${day}</time>${dayEntries.length?`<span class="calendar-paw" aria-hidden="true">${CALENDAR_PAW_SVG}</span><strong>${yen(total)}</strong>`:''}</button>`);
      } else {
        cells.push(`<span class="calendar-day${isToday?' is-today':''}" role="gridcell" aria-label="${calendarYear}年${calendarMonth + 1}月${day}日、貯金記録なし"><time datetime="${calendarYear}-${String(calendarMonth + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}">${day}</time></span>`);
      }
    }
    grid.innerHTML = cells.join('');
  }
  function shiftCalendarMonth(offset) { const target = new Date(calendarYear, calendarMonth + offset, 1); calendarYear = target.getFullYear(); calendarMonth = target.getMonth(); renderCalendar(); }
  function showCurrentCalendarMonth() { const now = new Date(); calendarYear = now.getFullYear(); calendarMonth = now.getMonth(); renderCalendar(); }
  function openCalendarDay(day) {
    const entries = (calendarRecordGroups(calendarYear, calendarMonth).get(day) || []).map((entry,index)=>({entry,index,date:localDate(entry.createdAt)})).sort((a,b)=>a.date-b.date||a.index-b.index).map(item=>item.entry),noteKey=window.ChokinDailyNotes.dateKeyFromParts(calendarYear,calendarMonth,day);
    $('#calendarDetailTitle').textContent = `${calendarYear}年${calendarMonth + 1}月${day}日の記録`;
    $('#calendarDetailList').innerHTML = entries.length?entries.map(entry => { const date = localDate(entry.createdAt), time = date.toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}), kind = entry.type === 'save' ? 'save' : entry.category, label = entry.type === 'save' ? '貯金' : categoryNames[entry.category], sign = entry.type === 'save' ? '＋' : '－'; return `<article class="calendar-detail-entry detail-${kind}"><div class="calendar-detail-main"><span class="calendar-detail-icon" aria-hidden="true">${CALENDAR_DETAIL_ICONS[kind]}</span><div><time datetime="${escapeHtml(entry.createdAt)}">${time}</time><b>${label}</b></div></div><strong>${sign}${yen(entry.amount)}</strong>${entry.memo ? `<p>${escapeHtml(entry.memo)}</p>` : ''}</article>`; }).join(''):'<p class="calendar-detail-empty">貯金・出費の記録はありません。</p>';
    $('#calendarDetailSaveTotal').textContent = yen(entries.filter(entry=>entry.type==='save').reduce((sum, entry) => sum + entry.amount, 0));
    $('#calendarDetailSpendTotal').textContent = yen(entries.filter(entry=>entry.type==='spend').reduce((sum, entry) => sum + entry.amount, 0));
    window.ChokinDailyNotes.renderCalendarDetail(noteKey);
    $('#calendarDayDetail').showModal();
  }
  function render() {
    const now = new Date(), month = entriesInMonth(now.getFullYear(), now.getMonth());
    const sum = (type, cat) => month.filter(x => x.type === type && (!cat || x.category === cat)).reduce((a,x)=>a+x.amount,0);
    const saving = sum('save'), regret = sum('spend','regret');
    $('#monthSave').textContent = yen(saving); $('#monthRegret').textContent = yen(regret); $('#monthNecessary').textContent = yen(sum('spend','necessary')); $('#monthBest').textContent = yen(sum('spend','best'));
    $('#futureScore').textContent = yen(saving-regret); $('#totalSave').textContent = yen(state.entries.filter(x=>x.type==='save').reduce((a,x)=>a+x.amount,0));
    const collectionStats=window.ChokinCollection.getStats(),progress=$('#homeCollectionProgress b');if(progress)progress.textContent=`${collectionStats.obtained} / ${collectionStats.total}匹`;
    renderList($('#recentList'), state.entries.slice(0,4)); renderList($('#historyList'), state.entries); renderQuickButtons();
    Object.entries(state.settings).forEach(([k,v]) => { $(`#${k}`).checked = v; });
    quickAmountsShown=state.quickAmounts;
    document.querySelectorAll('[data-quick-input]').forEach((input, index) => { input.value = quickAmountsShown[index]; });
    renderCollection(); renderCoins(); window.ChokinDailyNotes.renderHome(); window.ChokinSavingsGoal.renderHome(); window.ChokinBadges.renderSettings(); if ($('#calendar')?.classList.contains('active')) renderCalendar(); if ($('#badges')?.classList.contains('active')) window.ChokinBadges.renderScreen();
  }
  function renderQuickButtons() {
    const container = $('#quickButtons'); if (!container) return;
    container.innerHTML = state.quickAmounts.map((amount, index) => `<button class="quick-button" data-quick="${amount}" ${quickLocked ? 'disabled' : ''}>＋${yen(amount).replace('¥','')}円</button>`).join('');
  }
  function renderCoins(){const coin=window.ChokinCoins.getState(),button=$('#catGacha'),transactionReady=window.ChokinGachaTransaction?.isReady?.()!==false;$('#coinBalance').innerHTML=`${coinIcon()} ${coin.balance}`;$('#dailyCoinStatus').textContent=`本日の貯金コイン：${window.ChokinCoins.hasDailyAward()?'獲得済み':'未獲得'}`;button.disabled=gachaLocked||coin.balance<1||!transactionReady;$('#coinHint').textContent=!transactionReady?gachaRecoveryMessage:coin.balance<1?`ねこコインがありません。今日初めて貯金するか、${window.ChokinDailyNotes.TEXT.name}を保存すると1枚獲得できます。`:'';}
  function scheduleCoinDayRefresh(){
    const now=new Date(),next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
    setTimeout(()=>{renderCoins();scheduleCoinDayRefresh();},Math.max(1000,next.getTime()-now.getTime()+1000));
  }
  function showWelcomeCoin(){const toast=document.createElement('div');toast.className='coin-welcome-toast';toast.innerHTML=`<b>ウェルカムねこコイン</b><strong>${coinIcon()} ＋1</strong>`;document.body.append(toast);setTimeout(()=>toast.remove(),3600);}
  function announceReceipt(message) {
    $('#quickUndoText').textContent = message;
    $('#receiptCopy').textContent = message;
  }
  function clearReceipt() {
    clearTimeout(undoTimer);
    pendingSave = null;
    if (document.activeElement === $('#undoQuick')) $('.bottom-nav .action-save').focus({preventScroll:true});
    $('#quickUndo').hidden = true;
    announceReceipt('');
  }
  function expireReceipt(ms = 5000) {
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => {
      if (document.hidden || document.querySelector('dialog[open]') || document.querySelector('#goalAchievement:not([hidden])') || undoBusy || document.activeElement === $('#undoQuick')) {
        expireReceipt(ms);
      } else clearReceipt();
    }, ms);
  }
  function showReceipt(entry) {
    clearReceipt();
    pendingSave = entry;
    $('#undoQuick').hidden = false;
    announceReceipt(entry.amount.toLocaleString('ja-JP') + '円を記録しました');
    $('#totalSave').textContent = yen(state.entries.filter(x=>x.type==='save').reduce((sum,x)=>sum+x.amount,0));
    window.ChokinBadges.evaluate({queue:false});
  }
  async function undoSave() {
    const expected = pendingSave;
    if (!expected || undoBusy || (quickLocked && !$('#celebration').classList.contains('show'))) return;
    undoBusy = true;
    $('#undoQuick').setAttribute('aria-disabled','true');
    let changed;
    try {
      changed = await persistMainIntent({type:'delete',expected});
    } catch(error) {
      reportMainSaveFailure(error,'貯金を取り消せませんでした');
      if (!quickLocked) expireReceipt();
      return;
    } finally {
      undoBusy = false;
      $('#undoQuick').removeAttribute('aria-disabled');
    }
    clearReceipt();
    if ($('#celebration').classList.contains('show')) closeEvent();
    else { render(); if(changed) window.ChokinBadges.evaluate(); }
    announceReceipt(changed ? '貯金を取り消しました' : 'この記録はすでにありません');
    $('#undoQuick').hidden = true;
    $('#quickUndo').hidden = false;
    expireReceipt(2400);
  }
  async function recordEntry(entry, failure) {
    clearReceipt();
    let committed;
    try { committed = await persistMainIntent({type:'add',entry}); }
    catch(error) {
      quickLocked=false;
      renderQuickButtons();
      reportMainSaveFailure(error,failure);
      return;
    }
    if (!committed) { quickLocked=false; render(); return; }
    const dailyCoinAwarded = entry.type==='save' && window.ChokinCoins.awardDaily();
    if (entry.type==='save') showReceipt(entry);
    enhancedCelebrate(entry,null,false,null,{dailyCoinAwarded});
    if (entry.type==='save') {
      $('#celebration').classList.add('has-save-undo');
      $('#celebration').setAttribute('aria-live','off');
      // Reuse the same action and saved entry during and after the animation.
      $('#closeEvent').after($('#undoQuick'));
      $('#skipEvent').focus({preventScroll:true});
    }
  }
  async function quickSave(amount) {
    if (quickLocked || undoBusy || !Number.isInteger(amount) || amount <= 0) return;
    quickLocked = true; renderQuickButtons();
    const entry = {id:crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, type:'save', amount, category:null, memo:'', createdAt:new Date().toISOString(), quick:true};
    await recordEntry(entry,'貯金を保存できませんでした');
  }
  function renderList(el, entries) {
    el.innerHTML = entries.length ? entries.map(x => `<article class="record"><div><b>${x.type==='save'?'貯金':categoryNames[x.category]}</b> <span class="tag">${x.type==='save'?'未来へ':x.category==='regret'?'記録済み':categoryNames[x.category]}</span><small>${new Date(x.createdAt).toLocaleString('ja-JP',{dateStyle:'short',timeStyle:'short'})}${x.memo ? `　${escapeHtml(x.memo)}` : ''}</small></div><div><b>${yen(x.amount)}</b>${el.id==='historyList'?` <button class="delete" aria-label="削除" data-delete="${x.id}">×</button>`:''}</div></article>`).join('') : '<p class="sub">まだ記録はありません。最初のイベントを起こしましょう。</p>';
  }
  const escapeHtml = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
  function renderCollection() {
    const statsHost=$('#collectionStats'),grid=$('#collectionGrid');if(!statsHost||!grid||!window.ChokinCats)return;
    const cats=window.ChokinCats.all.filter(cat=>cat.enabled!==false).slice().sort((a,b)=>a.sortOrder-b.sortOrder),stats=window.ChokinCollection.getStats();
    statsHost.innerHTML=`<div class="collection-summary"><div class="collection-total"><div><span>取得猫</span><strong>${stats.obtained} / ${stats.total}匹</strong></div><b>猫メダル：${stats.totalCatMedals}</b></div><div class="collection-progress" aria-label="コンプリート率 ${stats.percent}％"><i style="width:${stats.percent}%"></i></div><div class="collection-rarities">${Object.entries(stats.byRarity).map(([rarity,value])=>`<span>${rarity}　${value.obtained} / ${value.total}</span>`).join('')}</div></div>`;
    const filtered=cats.filter(cat=>{const obtained=window.ChokinCollection.isObtained(cat.id);return collectionFilter==='all'||collectionFilter==='obtained'&&obtained||collectionFilter==='unobtained'&&!obtained||cat.rarity===collectionFilter;});
    grid.innerHTML=filtered.length?filtered.map(cat=>{const record=window.ChokinCollection.getRecord(cat.id),obtained=record.obtained;return `<button class="collection-card ${obtained?'obtained':'unobtained'}" data-collection-cat="${cat.id}" style="--cat-theme:${cat.themeColor};--cat-accent:${cat.accentColor}">${pawFallback('collection-fallback')}<img src="./${cat.imagePath}" alt="${obtained?escapeHtml(cat.name):''}" onerror="this.hidden=true">${obtained?'<em>取得済み</em>':''}<b>${obtained?escapeHtml(cat.name):'？？？'}</b><small>${cat.rarity}${obtained?`・登場${record.obtainedCount}回`:'・未取得'}</small></button>`;}).join(''):'<p class="sub">該当する猫はいません。</p>';
    document.querySelectorAll('[data-collection-filter]').forEach(button=>button.classList.toggle('active',button.dataset.collectionFilter===collectionFilter));
  }
  function openCollectionDetail(catId) {
    const cat=window.ChokinCats.get(catId),record=window.ChokinCollection.getRecord(catId);if(!record.obtained)return;
    const date=record.firstObtainedAt?new Date(record.firstObtainedAt).toLocaleString('ja-JP',{dateStyle:'medium',timeStyle:'short'}):'―';
    $('#collectionDetailBody').innerHTML=`<div style="--cat-accent:${cat.accentColor}"><img src="./${cat.imagePath}" alt="${escapeHtml(cat.name)}" onerror="this.hidden=true"><small>${cat.rarity}</small><h3>${escapeHtml(cat.name)}</h3><p>${escapeHtml(cat.message)}</p><dl><dt>初取得</dt><dd>${date}</dd><dt>初取得金額</dt><dd>${record.firstAmount?yen(record.firstAmount):'―'}</dd><dt>累計登場</dt><dd>${record.obtainedCount}回</dd><dt>重複</dt><dd>${record.duplicateCount}回</dd><dt>獲得メダル</dt><dd>${record.medalsEarned}枚</dd><dt>FEVER</dt><dd>${escapeHtml(cat.feverTitle)}</dd></dl></div>`;$('#collectionDetail').showModal();
  }
  function navigate(id) { window.ChokinSavingsGoal?.onNavigate?.(); window.ChokinGoalHistory?.onNavigate?.(id); document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id===id)); window.scrollTo(0,0); if(id==='calendar') showCurrentCalendarMonth(); if(id==='goal') window.ChokinSavingsGoal.renderDetail(); if(id==='goal-album') window.ChokinGoalHistory.renderAlbum(); if(id==='badges'){window.ChokinBadges.evaluate();window.ChokinBadges.renderScreen();} if(id==='history'||id==='collection') render(); }
  function openForm(mode, preset=0) { formMode=mode; $('#formTitle').textContent=mode==='save'?'貯金する':'お金を使った'; $('#categoryWrap').hidden=mode==='save'; $('#amount').value=preset||''; $('#memo').value=''; $('#entryForm .submit').textContent=mode==='save'?'記録して、イベントを起こす':'記録して、イベントを起こす'; navigate('form'); setTimeout(()=>$('#amount').focus(),50); }
  function sound(kind) { if(!state.settings.sound || !window.AudioContext) return; try { const c=new AudioContext(), o=c.createOscillator(), g=c.createGain(); o.connect(g);g.connect(c.destination);o.frequency.value=kind==='regret'?160:kind==='best'?520:760;g.gain.setValueAtTime(.001,c.currentTime);g.gain.exponentialRampToValueAtTime(.12,c.currentTime+.02);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.45);o.start();o.stop(c.currentTime+.46); } catch {} }
  function haptic(kind) { if(state.settings.vibration && navigator.vibrate) navigator.vibrate(kind==='regret'?[80,60,80]:[35,35,70]); }
  function stageSound(rarity, confirmed, tierLevel=0) { if(!state.settings.sound||!window.AudioContext)return; try{const context=new AudioContext(),rank=Math.max(['NORMAL','RARE','SUPER','ULTRA','LEGEND'].indexOf(rarity),Math.max(0,tierLevel-1)),tone=(frequency,start,duration,gain=.08)=>{const oscillator=context.createOscillator(),volume=context.createGain();oscillator.connect(volume);volume.connect(context.destination);oscillator.type=rank>=3?'sawtooth':'sine';oscillator.frequency.setValueAtTime(frequency,context.currentTime+start);volume.gain.setValueAtTime(.001,context.currentTime+start);volume.gain.exponentialRampToValueAtTime(gain,context.currentTime+start+.02);volume.gain.exponentialRampToValueAtTime(.001,context.currentTime+start+duration);oscillator.start(context.currentTime+start);oscillator.stop(context.currentTime+start+duration+.02);};tone(330,0,.16,.05);tone(440,.48,.18,.055);if(confirmed||tierLevel>=4)tone(880,1.35,.16,.07);[523,659,784].slice(0,rank>=3?3:2).forEach((frequency,index)=>tone(frequency,2.12+index*.05,.55,.08+Math.min(3,tierLevel)*.008));}catch{} }
  function stageHaptic(rarity, tierLevel=0) { if(!state.settings.vibration||!navigator.vibrate)return; const strong=['ULTRA','LEGEND'].includes(rarity)||tierLevel>=4,fever=tierLevel>=5;navigator.vibrate(fever?[30,80,45,110,90,40,130]:strong?[25,160,35,700,90,35,140]:tierLevel>=2?[20,130,30,260,65]:[20,190,25,850,70]); }
  const pick = a => a[Math.floor(Math.random()*a.length)];
  const sceneSvg = (className, content) => `<svg class="scene-svg ${className}" viewBox="0 0 400 520" role="img" aria-label="${className.replace('-scene','')}演出"><defs><linearGradient id="goldMetal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff3a3"/><stop offset=".48" stop-color="#f7b52c"/><stop offset="1" stop-color="#9a4f09"/></linearGradient><linearGradient id="catFur" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff4dc"/><stop offset="1" stop-color="#df9f65"/></linearGradient><radialGradient id="spaceCore"><stop stop-color="#fff"/><stop offset=".25" stop-color="#9ee5ff"/><stop offset=".7" stop-color="#7865e8" stop-opacity=".7"/><stop offset="1" stop-color="#171342" stop-opacity="0"/></radialGradient></defs>${content}</svg>`;
  const catBodySvg = (className='cat-body') => `<g class="${className}"><ellipse class="cat-shadow" cx="205" cy="420" rx="104" ry="22" fill="#000" opacity=".32"/><path class="cat-tail ink" d="M118 364C48 357 54 284 94 300C120 310 88 339 73 319" fill="none" stroke="#c8814f" stroke-width="26"/><ellipse class="ink" cx="202" cy="351" rx="91" ry="81" fill="url(#catFur)"/><path class="ink" d="M124 246L139 161L187 201C198 197 211 197 223 201L269 161L282 247Z" fill="url(#catFur)"/><ellipse class="ink" cx="203" cy="252" rx="86" ry="71" fill="url(#catFur)"/><path d="M142 205L149 180L172 204" fill="#e89e9e"/><path d="M237 204L260 180L267 208" fill="#e89e9e"/><g class="cat-eyes" fill="#291b22"><ellipse cx="171" cy="244" rx="8" ry="12"/><ellipse cx="236" cy="244" rx="8" ry="12"/></g><path class="fine" d="M196 267Q203 274 210 267M203 274V282M203 282Q190 290 181 280M203 282Q216 291 226 280" fill="none" stroke="#291b22" stroke-width="5" stroke-linecap="round"/><path d="M196 264L210 264L203 273Z" fill="#d97878"/><path class="fine" d="M155 269L113 259M155 280L109 283M250 269L293 258M250 280L298 284" stroke="#291b22" stroke-width="5" stroke-linecap="round"/><path class="cat-paw ink" d="M248 356Q294 322 304 349Q308 374 262 388" fill="url(#catFur)"/><path class="ink" d="M158 395Q153 430 175 436M239 395Q244 430 223 436" fill="none" stroke="#291b22" stroke-width="22"/></g>`;
  const buildSceneVisual = (showName, type) => {
    // These scenes use the current raster assets exclusively.  The empty,
    // neutral node keeps the stage safe while an asset is loading or missing;
    // it must never reveal the legacy SVG illustration underneath.
    if (showName.includes('legendary')) return '<div class="scene-safe-fallback scene-safe-temple" aria-hidden="true"></div>';
    if (showName === 'cosmic') return '<div class="scene-safe-fallback scene-safe-cosmic" aria-hidden="true"></div>';
    if (showName.includes('treasure')) return '<div class="scene-safe-fallback scene-safe-treasure" aria-hidden="true"></div>';
    if (showName === 'gold' || showName === 'solar') return sceneSvg('gold-scene', `<g class="light-seed"><circle cx="200" cy="255" r="12" fill="#fff"/><circle cx="200" cy="255" r="38" fill="#ffe77b" opacity=".25"/></g><g class="burst-rays" stroke="#ffd33d" stroke-width="13" stroke-linecap="round">${Array.from({length:16},(_,i)=>`<line x1="200" y1="91" x2="200" y2="28" transform="rotate(${i*22.5} 200 255)"/>`).join('')}</g><g class="burst-core"><circle cx="200" cy="255" r="118" fill="#ffb51d" opacity=".18"/><circle class="ink" cx="200" cy="255" r="82" fill="url(#goldMetal)"/><path d="M200 190L217 233L264 236L227 266L238 312L200 286L162 312L173 266L136 236L183 233Z" fill="#fff2a0"/></g><g class="laurel" fill="none" stroke="#ffd45a" stroke-width="11" stroke-linecap="round"><path d="M92 335Q63 273 91 212M308 335Q337 273 309 212"/><path d="M91 315L55 298M86 276L50 258M91 236L61 214M309 315L345 298M314 276L350 258M309 236L339 214"/></g>`);
    if (showName === 'shock') return sceneSvg('shock-scene', `<g class="reactor"><circle cx="200" cy="255" r="85" fill="#072633" stroke="#3ddff4" stroke-width="8"/><circle cx="200" cy="255" r="55" fill="#21c8e3" opacity=".34"/><circle cx="200" cy="255" r="28" fill="#e9ffff"/><path d="M200 138L220 199L282 172L254 230L316 255L254 280L282 339L220 311L200 372L180 311L118 339L146 280L84 255L146 230L118 172L180 199Z" fill="#7deeff" opacity=".55"/></g><circle class="shock-ring" style="--ring-delay:.72s" cx="200" cy="255" r="72" fill="none" stroke="#a9f7ff" stroke-width="8"/><circle class="shock-ring" style="--ring-delay:.9s" cx="200" cy="255" r="72" fill="none" stroke="#5eeaff" stroke-width="6"/><circle class="shock-ring" style="--ring-delay:1.06s" cx="200" cy="255" r="72" fill="none" stroke="#fff" stroke-width="4"/><g class="energy-spikes" stroke="#d9ffff" stroke-width="8">${Array.from({length:8},(_,i)=>`<line x1="200" y1="120" x2="200" y2="57" transform="rotate(${i*45} 200 255)"/>`).join('')}</g>`);
    if (showName.includes('cat-blessing')) return sceneSvg('cat-scene', `<g class="blessing-halo" fill="none" stroke="#ffd8f0" stroke-width="9">${Array.from({length:10},(_,i)=>`<line x1="200" y1="126" x2="200" y2="53" transform="rotate(${i*36} 200 260)"/>`).join('')}</g>${catBodySvg()}<g class="act-finale" fill="#ffd55b"><circle cx="89" cy="169" r="13"/><circle cx="315" cy="190" r="10"/><path d="M317 115L326 138L350 140L331 155L337 179L317 166L297 179L303 155L284 140L308 138Z"/></g>`);
    if (type === 'regret') return sceneSvg('regret-scene', `${catBodySvg()}<g class="receipt"><path class="ink" d="M260 110H352V328L340 316L328 328L316 316L304 328L292 316L280 328L268 316L260 326Z" fill="#fff5e6"/><path d="M280 152H334M280 183H326M280 214H338M280 252H315" stroke="#8c7880" stroke-width="7"/><path d="M292 280H337" stroke="#d0465d" stroke-width="10"/></g><g class="alert-mark"><circle cx="315" cy="84" r="43" fill="#e53049" stroke="#ffe0e4" stroke-width="7"/><path d="M315 57V88M315 106V108" stroke="#fff" stroke-width="11" stroke-linecap="round"/></g>`);
    if (type === 'necessary') return sceneSvg('necessary-scene', '');
    return sceneSvg('best-scene', `<g class="spotlights"><path d="M48 0L177 436H82Z" fill="#ffb4ec" opacity=".26"/><path d="M352 0L223 436H318Z" fill="#ffe989" opacity=".25"/></g><g class="royal-cat">${catBodySvg()}<path d="M120 324Q82 373 120 430L173 386Z" fill="#833ab5" stroke="#291b22" stroke-width="8"/><path class="royal-paw ink" d="M255 348Q310 305 322 338Q326 371 270 394" fill="url(#catFur)"/></g><g class="crown"><path class="ink" d="M145 185L160 112L198 150L235 108L260 185Z" fill="url(#goldMetal)"/><circle cx="160" cy="112" r="9" fill="#ef5f8f"/><circle cx="235" cy="108" r="9" fill="#68cfff"/></g>`);
  };
  function animateEventAmount(amount, reduced, plus=false) {
    const token = ++amountAnimationToken, target = $('#eventAmount');
    const format=value=>`${plus?'＋':''}￥${Number(value||0).toLocaleString('ja-JP')}`;
    target.replaceChildren();
    const appendPart=(className,text)=>{const part=document.createElement('span');part.className=className;part.textContent=text;target.append(part);return part;};
    if(plus)appendPart('amount-plus','＋');
    appendPart('amount-yen','￥');
    const digits=appendPart('amount-digits','0'),render=value=>{digits.textContent=Number(value||0).toLocaleString('ja-JP');};
    const amountLength=format(amount).length;target.className=amountLength>=12?'amount-xxl':amountLength>=10?'amount-xl':amountLength>=8?'amount-long':'';
    if (reduced) { render(amount); return; }
    render(0);
    setTimeout(() => { const start = performance.now(), duration = 760; const tick = now => { if (token !== amountAnimationToken) return; const progress = Math.min(1,(now-start)/duration), eased = 1-Math.pow(1-progress,3); render(Math.round(amount*eased)); if (progress < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }, 2420);
  }
  function visibleHeroRect(hero) {
    if(hero.ownerSVGElement&&typeof hero.getBBox==='function'){
      try{
        const svg=hero.ownerSVGElement,svgRect=svg.getBoundingClientRect(),viewBox=svg.viewBox.baseVal,bbox=hero.getBBox();
        if(viewBox.width&&viewBox.height&&bbox.width&&bbox.height){
          const scaleX=svgRect.width/viewBox.width,scaleY=svgRect.height/viewBox.height,left=svgRect.left+(bbox.x-viewBox.x)*scaleX,top=svgRect.top+(bbox.y-viewBox.y)*scaleY,width=bbox.width*scaleX,height=bbox.height*scaleY;
          return {left,top,right:left+width,bottom:top+height,width,height};
        }
      }catch{}
    }
    const rect=hero.getBoundingClientRect();
    if(hero.tagName==='IMG'&&hero.naturalWidth&&hero.naturalHeight){
      const ratio=hero.naturalWidth/hero.naturalHeight,boxRatio=rect.width/Math.max(1,rect.height);
      const width=boxRatio>ratio?rect.height*ratio:rect.width,height=boxRatio>ratio?rect.height:rect.width/ratio;
      return {left:rect.left+(rect.width-width)/2,top:rect.top+(rect.height-height)/2,right:rect.left+(rect.width+width)/2,bottom:rect.top+(rect.height+height)/2,width,height};
    }
    return rect;
  }
  function layoutSaveCheerCats() {
    const box=$('#celebration'),layer=$('#saveCheer'),scene=$('#sceneVisual');
    if(!box?.classList.contains('save-spectacle')||!layer||!scene)return;
    const cats=[...layer.querySelectorAll('.save-cheer-cat')];
    if(![2,4].includes(cats.length))return;
    const mounted=scene.querySelector('.generated-scene-main:not(.asset-chest-closed)')||scene.querySelector('.generated-scene-main');
    const svgHero=scene.querySelector('.maneki,.burst-core,.planet,.reactor,.cat-body,.royal-cat,.desk-cat,.chest-body');
    const hero=mounted||svgHero||scene.querySelector('.scene-svg');
    if(!hero)return;
    const layerRect=layer.getBoundingClientRect(),heroRect=visibleHeroRect(hero),edge=24;
    const safe={left:heroRect.left-layerRect.left+heroRect.width*.2,right:heroRect.right-layerRect.left-heroRect.width*.2,top:heroRect.top-layerRect.top+heroRect.height*.2,bottom:heroRect.bottom-layerRect.top-heroRect.height*.2};
    layer.dataset.heroSafe=`${Math.round(safe.left)},${Math.round(safe.top)},${Math.round(safe.right)},${Math.round(safe.bottom)}`;
    const metrics=cats.map(cat=>{cat.style.removeProperty('width');cat.style.removeProperty('height');cat.style.removeProperty('right');cat.style.removeProperty('translate');return {cat,width:cat.offsetWidth,height:cat.offsetHeight};});
    const leftTop=edge,rightBottom=Math.max(edge,layerRect.height-metrics[0].height-edge),rightShift=cats.length===4?Math.max(42,(rightBottom-leftTop)*.3):Math.max(42,layerRect.height*.17),leftBottom=Math.max(edge,rightBottom-rightShift),rightTop=Math.min(rightBottom,leftTop+rightShift);
    metrics.forEach(({cat},index)=>{
      cat.style.removeProperty('width');cat.style.removeProperty('height');cat.style.removeProperty('right');cat.style.removeProperty('translate');
      let width=cat.offsetWidth,height=cat.offsetHeight;
      const slot=cat.dataset.slot||(['left-top','right-top','left-bottom','right-bottom'][index]),left=slot.startsWith('left'),top=slot.endsWith('top');
      let x=left?edge:layerRect.width-width-edge,y=slot==='left-top'?leftTop:slot==='right-top'?rightTop:slot==='left-bottom'?leftBottom:rightBottom;
      const overlapArea=()=>{const overlapW=Math.max(0,Math.min(x+width,safe.right)-Math.max(x,safe.left)),overlapH=Math.max(0,Math.min(y+height,safe.bottom)-Math.max(y,safe.top));return overlapW*overlapH;};
      if(overlapArea()>width*height*.18){
        const available=Math.max(0,left?safe.left-edge-4:layerRect.width-safe.right-edge-4),scale=Math.min(1,available/Math.max(1,width));
        if(scale<.94){const safeScale=Math.max(.82,scale);width=Math.round(width*safeScale);height=Math.round(height*safeScale);cat.style.width=`${width}px`;cat.style.height=`${height}px`;}
        x=left?edge:layerRect.width-width-edge;
      }
      x=Math.max(edge,Math.min(layerRect.width-width-edge,x));y=Math.max(edge,Math.min(layerRect.height-height-edge,y));
      cat.style.left=`${Math.round(x)}px`;cat.style.top=`${Math.round(y)}px`;
    });
  }
  addEventListener('resize',()=>requestAnimationFrame(layoutSaveCheerCats),{passive:true});
  function buildSaveCheerCats(saveRank) {
    if (!window.ChokinCats?.all) return '';
    const pool = window.ChokinCats.all.filter(cat => cat.enabled !== false && (cat.rarity === 'NORMAL' || cat.rarity === 'RARE'));
    if (!pool.length) return '';
    const count = saveRank.level >= 3 ? 4 : 2;
    const selected = pool.slice().sort(() => Math.random() - .5).slice(0, count);
    const slots=['left-top','right-top','left-bottom','right-bottom'];
    return selected.map((cat,index)=>`<span class="save-cheer-cat cheer-${index+1}" data-slot="${slots[index]}" data-cat-id="${cat.id}" data-rarity="${cat.rarity}" style="--cat-accent:${cat.accentColor};--cat-theme:${cat.themeColor}">${pawFallback('save-cheer-fallback')}<img src="./${cat.imagePath}" alt="" onerror="this.hidden=true"></span>`).join('');
  }
  // Visual-only branch. Both entry paths have already committed before reaching here.
  let dragonScene;
  function showDragon(box, amount, label, preview, options) {
    dragonScene?.abort();
    const session = dragonScene = new AbortController();
    const {signal} = session;
    previewActive = preview;
    amountAnimationToken++;
    window.ChokinCanvasFX?.stop(true);
    window.ChokinAssets?.clear($('#sceneVisual'));
    box.className = 'celebration show four-stage save save-spectacle save-tier-ultra dragon-save' + (preview ? ' preview-mode' : '');
    $('#sceneVisual').innerHTML = options.dailyCoinAwarded
      ? `<div class="daily-coin-award"><b>本日のねこコイン獲得！</b><strong>${coinIcon()} ＋1</strong></div>` : '';
    $('#eventType').textContent = label;
    $('#eventMessage').textContent = $('#eventNote').textContent = '';
    $('#revenge').hidden = true;
    const target = $('#eventAmount');
    target.className = '';
    target.innerHTML = '<span class="amount-plus">＋</span><span class="amount-digits"></span><span class="amount-yen">円</span>';
    target.querySelector('.amount-digits').textContent = String(amount);
    const poster = document.createElement('img');
    poster.className = 'dragon-poster';
    poster.alt = '';
    poster.setAttribute('aria-hidden','true');
    poster.addEventListener('error',()=>{poster.src='./assets/cats-transparent/cat_dragon.png';},{once:true});
    poster.src='./assets/scenes/ultra-dragon.webp';
    $('#sceneVisual').prepend(poster);
    box.setAttribute('aria-hidden','false');
    $('#skipEvent').focus({preventScroll:true});

    let audio;
    const vibrate = !options.silentStart && state.settings.vibration && !!navigator.vibrate;
    function stopSound(){
      if(audio){audio.close().catch(()=>{});audio=null;}
    }
    function fallback(){
      if(signal.aborted)return;
      session.abort();
      box.classList.remove('dragon-canvas-ready');
      box.classList.add('dragon-fallback');
      // CSS alone completes this version if decoding, Canvas, or RAF failed.
    }
    function loadDragon(){
      return import('./ultra-dragon-atlas.js?v=1');
    }
    // A missing scene must never hide the recorded amount or trap the user.
    const timer = setTimeout(fallback, 1600);
    signal.addEventListener('abort',()=>{
      clearTimeout(timer);
      stopSound();
      if(vibrate)navigator.vibrate(0);
    },{once:true});
    if(!options.silentStart && state.settings.sound && window.AudioContext){
      try{audio = new AudioContext();}catch{/* Audio is optional. */}
    }
    loadDragon().then(async scene=>{
      if(signal.aborted)return;
      await scene.prepare();
      if(signal.aborted)return;
      clearTimeout(timer);
      scene.play($('#fxCanvas'),signal,audio,stopSound,fallback,()=>box.classList.add('dragon-canvas-ready'));
      if(vibrate)navigator.vibrate([30,880,45,625,60,550,80,590,155]);
    }).catch(fallback);
  }
  function enhancedCelebrate(entry, forcedShow = null, preview = false, forcedRarity = null, options={}) {
    const box = $('#celebration'), isGacha=entry.type==='gacha', type = entry.type === 'save'||isGacha ? 'save' : entry.category;
    if(!box.contains(document.activeElement)&&document.activeElement!==document.body)celebrationReturnFocus=document.activeElement;
    const reduced = !state.settings.effects || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const power = entry.amount >= 10000 ? 'legendary' : entry.amount >= 5000 ? 'large' : entry.amount < 1000 ? 'small' : 'medium', saveRank=saveRankFor(Math.max(1,entry.amount));
    if(entry.type==='save' && saveRank.key==='ultra' && !reduced && (!preview || forcedShow==='normal')){
      showDragon(box,entry.amount,saveRank.label,preview,options);
      return;
    }
    const expenseShows = {
      regret: [{name:'regret'},{name:'regret shock'}],
      necessary: [{name:'necessary'},{name:'necessary calm'}],
      best: [{name:'best'},{name:'best royal'}]
    };
    const gamePlan=options.gamePlan||(type==='save'?window.ChokinGameFX.plan({amount:entry.amount,forcedShow,forcedRarity}):null);
    const show=type==='save'?{name:gamePlan.visualShow||gamePlan.show,rare:gamePlan.rarity==='LEGEND'}:pick(expenseShows[type]);
    const rarity=gamePlan?.rarity||'NORMAL',confirmed=!!gamePlan?.confirmed;
    const focusCat=options.collectionResult?.cat||gamePlan?.cat||(gamePlan?.slotResult?(gamePlan.slotResult.same?gamePlan.slotResult.cats[0]:gamePlan.slotResult.cats[1]||gamePlan.slotResult.cats.find(Boolean)):null);
    const previewCollection=preview&&show.name.startsWith('gacha-')&&focusCat?{cat:focusCat,isNew:true,medals:1,stats:window.ChokinCollection.getStats(),completedNow:false,preview:true}:null;
    const collectionResult=options.collectionResult||previewCollection,gachaResultMode=isGacha||!!collectionResult;
    const saveSpectacle=type==='save'&&!isGacha&&show.name!=='cat-slot'&&!show.name.startsWith('gacha-');
    let gameVisual=gamePlan?window.ChokinGameFX.visual(gamePlan):'';
    if(isGacha&&gamePlan?.cutIn&&!gamePlan.show.startsWith('gacha-'))gameVisual+=`<div class="hot-cutin"><img src="./${focusCat.imagePath}" alt="" aria-hidden="true"><b>激熱</b></div>`;
    if(collectionResult){const progress=`猫図鑑 ${collectionResult.stats.obtained} / ${collectionResult.stats.total}匹`,medalLine=collectionResult.medals?`猫メダル ＋${collectionResult.medals}${collectionResult.preview?'（プレビュー）':''}<br>`:'',nameSize=Math.max(18,Math.min(34,Math.floor(190/[...focusCat.name].length)));gameVisual+=`<div class="collection-reveal ${collectionResult.isNew?'new':'duplicate'}" style="--cat-accent:${focusCat.accentColor};--cat-theme:${focusCat.themeColor};--cat-name-size:${nameSize}px"><strong class="gacha-result-rarity">${focusCat.rarity}</strong><span class="collection-badge">${collectionResult.isNew?(focusCat.rarity==='LEGEND'?'NEW LEGEND CAT！':'NEW CAT！'):'再会'}</span>${pawFallback('collection-fallback-result')}<img src="./${focusCat.imagePath}" alt="${escapeHtml(focusCat.name)}" onerror="this.hidden=true"><b>${escapeHtml(focusCat.name)}</b><small>${medalLine}${progress}</small></div>`;if(collectionResult.completedNow)gameVisual+='<div class="collection-complete"><b>CAT COLLECTION COMPLETE</b><span>全猫コンプリート！<br>猫図鑑完成</span></div>';}
    if(options.dailyCoinAwarded)gameVisual+=`<div class="daily-coin-award"><b>本日のねこコイン獲得！</b><strong>${coinIcon()} ＋1</strong></div>`;
    previewActive = preview;
    const modeClass=show.name==='cat-slot'?' slot':show.name.startsWith('gacha-')?' gacha':'';
    box.className = `celebration show four-stage ${type} ${show.name} ${power} rarity-${rarity.toLowerCase()} omen-${gamePlan?.omen||'eyes'}${confirmed?' confirmed':''}${modeClass}${saveSpectacle?` save-spectacle save-tier-${saveRank.key}`:''}${reduced ? ' reduced' : ''}${preview ? ' preview-mode' : ''}${gachaResultMode?' gacha-result-mode':''}${collectionResult?collectionResult.isNew?' new-cat':' duplicate-cat':''}${collectionResult?.completedNow?' collection-completed':''}`;
    window.ChokinAssets?.clear($('#sceneVisual'));
    $('#sceneVisual').innerHTML = gameVisual || buildSceneVisual(show.name, type);
    $('#saveCheer').innerHTML = saveSpectacle ? buildSaveCheerCats(saveRank) : '';
    $('#saveCheer').className=`save-cheer-layer cheer-count-${saveSpectacle?$('#saveCheer').children.length:0}`;
    const dynamicCat=show.name.startsWith('gacha-')||show.name==='cat-slot'?(gamePlan?.cat||gamePlan?.slotResult):null;
    const assetMount=dynamicCat?Promise.resolve(false):window.ChokinAssets?.mount($('#sceneVisual'), show.name, type);
    if(saveSpectacle){requestAnimationFrame(layoutSaveCheerCats);$('#saveCheer').querySelectorAll('img').forEach(image=>{if(!image.complete)image.addEventListener('load',()=>requestAnimationFrame(layoutSaveCheerCats),{once:true});});Promise.resolve(assetMount).finally(()=>requestAnimationFrame(layoutSaveCheerCats));}
    window.ChokinCanvasFX?.start($('#fxCanvas'), show.name, type, {reduced,rarity:gamePlan?.rarity||'NORMAL',spectacle:saveSpectacle,spectacleLevel:saveRank.level});
    $('#eventType').textContent = gachaResultMode?rarity:saveSpectacle?saveRank.label:preview?'演出プレビュー':categoryNames[type];
    $('#eventMessage').textContent = gachaResultMode?(collectionResult?.isNew?'NEW CAT':'再会'):'';
    $('#eventNote').textContent = '';
    if(gachaResultMode){amountAnimationToken++;$('#eventAmount').textContent=focusCat?.name||'';}else animateEventAmount(entry.amount,reduced,type==='save');
    $('#revenge').hidden = type !== 'regret'; revengeAmount = Math.round(entry.amount * .1);
    const canvasPrimary = show.name === 'cosmic' || show.name.includes('treasure') || show.name.includes('legendary');
    const tierParticles=[18,24,32,40,48,56][saveRank.level];
    const count = reduced ? 0 : saveSpectacle ? (canvasPrimary ? Math.max(12,Math.round(tierParticles*.55)) : tierParticles) : type === 'save' ? 12 : 8;
    $('#particles').innerHTML = Array.from({length:count}, (_,i) => `<i style="--x:${Math.random()*100}%;--y:${42+Math.random()*72}%;--d:${(i%14)*.075}s;transform:scale(${.55+Math.random()*1.8})"></i>`).join('');
    box.setAttribute('aria-hidden','false'); if(!options.silentStart){if(type==='save'){stageSound(rarity,confirmed,saveRank.level);stageHaptic(rarity,saveRank.level);}else{sound(type);haptic(type);}}
  }
  function showGachaFallback(plan,result){const cat=result.cat,progress=`猫図鑑 ${result.stats.obtained} / ${result.stats.total}匹`,nameSize=Math.max(18,Math.min(34,Math.floor(190/[...cat.name].length))),box=$('#celebration');box.className=`celebration show save gacha-result-mode rarity-${cat.rarity.toLowerCase()} ${result.isNew?'new-cat':'duplicate-cat'}`;$('#sceneVisual').innerHTML=`<div class="collection-reveal ${result.isNew?'new':'duplicate'}" style="--cat-accent:${cat.accentColor};--cat-theme:${cat.themeColor};--cat-name-size:${nameSize}px"><strong class="gacha-result-rarity">${cat.rarity}</strong><span class="collection-badge">${result.isNew?'NEW CAT！':'再会'}</span>${pawFallback('collection-fallback-result')}<img src="./${cat.imagePath}" alt="${escapeHtml(cat.name)}" onerror="this.hidden=true"><b>${escapeHtml(cat.name)}</b><small>${result.medals?`猫メダル ＋${result.medals}<br>`:''}${progress}</small></div>`;$('#eventType').textContent=cat.rarity;$('#eventMessage').textContent=result.isNew?'NEW CAT':'再会';$('#eventAmount').textContent=cat.name;$('#eventNote').textContent='';$('#revenge').hidden=true;box.setAttribute('aria-hidden','false');window.ChokinCanvasFX?.start($('#fxCanvas'),'gold','save',{reduced:true,rarity:cat.rarity});}
  function playCapsuleGacha(plan,result,preview=false){
    const box=$('#celebration'),reduced=!state.settings.effects||matchMedia('(prefers-reduced-motion: reduce)').matches,entry={type:'gacha',amount:0,category:null,memo:'',createdAt:new Date().toISOString()};
    if(!box.contains(document.activeElement)&&document.activeElement!==document.body)celebrationReturnFocus=document.activeElement;
    capsuleGachaSession?.cleanup();window.ChokinCanvasFX?.stop(true);window.ChokinAssets?.clear($('#sceneVisual'));previewActive=preview;
    box.className=`celebration show capsule-gacha-playing rarity-${plan.rarity.toLowerCase()}${reduced?' reduced':''}${preview?' preview-mode':''}`;box.setAttribute('aria-hidden','false');
    $('#sceneVisual').innerHTML='';$('#saveCheer').innerHTML='';$('#particles').innerHTML='';$('#eventType').textContent='';$('#eventMessage').textContent='';$('#eventAmount').textContent='';$('#eventNote').textContent='';$('#revenge').hidden=true;$('#closeEvent').textContent=preview?'設定へ戻る':'ホームへ';
    window.ChokinCanvasFX?.start($('#fxCanvas'),'cosmic','save',{reduced,rarity:plan.rarity});
    try{
      capsuleGachaSession=window.ChokinCapsuleGacha.play({host:$('#sceneVisual'),rarity:plan.rarity,reduced,onTap:()=>sound('save'),onPop:()=>{stageSound(plan.rarity,plan.confirmed,3);stageHaptic(plan.rarity,3);},onReveal:()=>{capsuleGachaSession=null;enhancedCelebrate(entry,null,preview,null,{gamePlan:plan,collectionResult:result,silentStart:true});}});
    }catch(error){console.error('カプセルねこガチャ演出を結果表示へ切り替えました。',error);capsuleGachaSession=null;enhancedCelebrate(entry,null,preview,null,{gamePlan:plan,collectionResult:result});}
  }
  function previewCapsuleGacha(){const plan=window.ChokinGameFX.plan({amount:5000,forcedShow:'gacha-rare',forcedRarity:'RARE'}),cat=plan.cat,result={cat,isNew:true,medals:0,stats:window.ChokinCollection.getStats(),completedNow:false,preview:true};playCapsuleGacha(plan,result,true);}
  async function startCatGacha(){
    if(gachaLocked)return;
    gachaLocked=true;renderCoins();let plan=null,result=null,committed=false;
    try{
      const runtime=CAT_LIFE_ENABLED?await loadCatLifeRuntime():null;
      const outcome=await runCatLifeOperation((financial,progression)=>{
        if(!syncGachaStores())throw new Error('ガチャの最新保存状態を確認できません。');
        if(!window.ChokinCoins.canSpend(1))return null;
        plan=window.ChokinGameFX.gachaPlan();
        const transactionId=window.ChokinGachaTransaction.createTransactionId(),createdAt=new Date().toISOString(),collectionChange=window.ChokinCollection.prepareRecord(plan.cat,null),coinChange=window.ChokinCoins.prepareSpend(1);
        if(!collectionChange||!coinChange)return null;
        const changes=[{key:window.ChokinCats.recentKey,raw:nextRecentRaw(plan.cat.id)},{key:window.ChokinCollection.key,raw:collectionChange.raw},{key:window.ChokinCoins.key,raw:coinChange.raw}];
        let catLifeIncluded=false,progressionIncluded=false;
        if(runtime&&collectionChange.result.isNew){
          const prepared=runtime.prepareFirstAcquisition({catId:plan.cat.id,collectionRecord:collectionChange.result.record,mainState:currentMainForLife(),timestamp:createdAt});
          if(!['prepared','exists'].includes(prepared.status))throw new Error(`猫生活の準備に失敗しました: ${prepared.status}`);
          if(prepared.included){changes.push({key:prepared.key,raw:prepared.raw});catLifeIncluded=true;}
          const financialActivation=financialActivationLoad();
          const progressionEnabled=financialActivation.status==='ok'&&financialActivation.state.enabled===true&&progression?.isEnabled();
          if(CAT_LIFE_GOAL_PROGRESSION_AVAILABLE&&progressionEnabled){
            const goalPrepared=progression.prepareAcquisition({catId:plan.cat.id,catLifeRaw:prepared.raw||JSON.stringify(prepared.root)});
            if(!['prepared','exists'].includes(goalPrepared.status))throw new Error(`猫の貯金の準備に失敗しました: ${goalPrepared.status}`);
            if(goalPrepared.included){changes.push({key:goalPrepared.key,raw:goalPrepared.raw});progressionIncluded=true;}
          }
        }
        const transaction=window.ChokinGachaTransaction.commit(changes,{transactionId,fingerprint:{catId:plan.cat.id,isNew:collectionChange.result.isNew,coinCost:1,catLifeIncluded,progressionIncluded,createdAt},applyAfter:()=>{if(!window.ChokinCollection.adoptRaw(collectionChange.raw)||!window.ChokinCoins.adoptRaw(coinChange.raw))throw new Error('保存結果を画面へ反映できませんでした。');},applyBefore:()=>{if(!syncGachaStores())throw new Error('開始前状態を画面へ反映できませんでした。');}});
        if(!transaction.ok)throw new Error(gachaStorageMessage);
        return collectionChange.result;
      });
      if(!outcome){gachaLocked=false;render();return;}
      result=outcome;committed=true;playCapsuleGacha(plan,result,false);void inspectCatLifeActivation();void processGoalProgression().finally(()=>processDailyCatLifeEvent());
    }catch(error){console.error('ねこガチャを開始できませんでした。',error);if(committed&&result)showGachaFallback(plan,result);else{syncGachaStores();gachaLocked=false;render();alert(gachaStorageMessage);}}
  }
  window.ChokinCatLifeBridge=Object.freeze({enabled:CAT_LIFE_ENABLED,eventsEnabled:CAT_LIFE_EVENTS_ENABLED,ensureLoaded:loadCatLifeRuntime,activateLegacy:activateOwnedLegacyCatLife});
  function closeEvent({dismissSaveUndo = false} = {}) {
    const wasPreview = previewActive, box = $('#celebration');
    const saved = box.contains($('#undoQuick'));
    const savedQuickAmount = pendingSave?.quick ? pendingSave.amount : null;
    // Choosing Home ends this receipt; Skip still offers a chance to undo.
    if (saved && dismissSaveUndo) clearReceipt();
    dragonScene?.abort();
    dragonScene=undefined;
    capsuleGachaSession?.cleanup(); capsuleGachaSession=null; previewActive=false; amountAnimationToken++;
    window.ChokinCanvasFX?.stop(true);
    window.ChokinAssets?.clear($('#sceneVisual'));
    if (saved) {
      $('#quickUndo').append($('#undoQuick'));
      $('#quickUndo').hidden = !pendingSave;
    }
    if (box.contains(document.activeElement)) {
      const target = saved ? $('.bottom-nav .action-save') : celebrationReturnFocus?.isConnected ? celebrationReturnFocus : document.querySelector(wasPreview?'#settings [data-nav="home"]':'[data-nav="home"]');
      target?.focus({preventScroll:true});
      if (box.contains(document.activeElement)) document.activeElement.blur();
    }
    box.className='celebration';
    box.setAttribute('aria-hidden','true');
    if (saved) box.setAttribute('aria-live','assertive');
    $('#sceneVisual').innerHTML=''; $('#saveCheer').innerHTML=''; $('#saveCheer').className='save-cheer-layer';
    $('#particles').innerHTML=''; $('#closeEvent').textContent='ホームへ';
    quickLocked=false; gachaLocked=false;
    navigate(wasPreview ? 'settings' : 'home');
    render();
    if (saved && !document.querySelector('dialog[open],#goalAchievement:not([hidden])')) {
      const quick = savedQuickAmount && document.querySelector('#quickButtons [data-quick="'+savedQuickAmount+'"]');
      (quick || $('.bottom-nav .action-save')).focus({preventScroll:true});
    }
    celebrationReturnFocus=null;
    window.ChokinBadges.evaluate();
    if (pendingSave) expireReceipt();
  }
  function setupQuickSettings() {
    const host = $('#settings'); if (!host || $('#quickSettings')) return;
    const section = document.createElement('section'); section.id = 'quickSettings'; section.className = 'quick-settings';
    section.innerHTML = `<h3>クイック貯金金額</h3><p>ホーム画面に表示する5つの金額です。</p><div class="quick-settings-grid">${state.quickAmounts.map((amount,index) => `<label>金額${index+1}<input type="number" min="1" step="1" inputmode="numeric" value="${amount}" data-quick-input></label>`).join('')}</div><button id="saveQuickAmounts" class="data-button">クイック金額を保存</button>`;
    const dataTools = host.querySelector('.data-tools'); host.insertBefore(section, dataTools || null);
    $('#saveQuickAmounts').onclick = async () => { const values = [...section.querySelectorAll('[data-quick-input]')].map(input => Number(input.value)); if (!validQuickAmounts(values)) { alert('5つすべてに、1円以上の整数を入力してください。'); return; } try{const changed=await persistMainIntent({type:'quickAmounts',values,expected:quickAmountsShown});quickAmountsShown=state.quickAmounts;renderQuickButtons();if(changed)alert('クイック貯金金額を保存しました。');}catch(error){reportMainSaveFailure(error,'クイック貯金金額を保存できませんでした');} };
  }
  function setupEffectPreview() {
    const host = $('#settings'); if (!host || $('#effectPreview')) return;
    const previews = window.ChokinGameFX.PREVIEWS;
    const section = document.createElement('section'); section.id='effectPreview'; section.className='effect-preview';
    section.innerHTML=`<h3>演出プレビュー</h3><p>履歴や集計を変更せずに再生します。</p><div class="preview-grid">${previews.map(([label,name,rarity,amount])=>`<button class="preview-button" data-preview="${name}" data-rarity="${name==='cat-slot'?'LEGEND':rarity}" data-preview-amount="${amount||5000}">${label}</button>`).join('')}</div>`;
    const dataTools=host.querySelector('.data-tools'); host.insertBefore(section,dataTools||null);
    section.querySelectorAll('[data-preview]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.preview==='capsule-gacha'){previewCapsuleGacha();return;}const necessary=button.dataset.preview==='necessary';$('#closeEvent').textContent='設定へ戻る';enhancedCelebrate({type:necessary?'spend':'save',amount:Number(button.dataset.previewAmount)||5000,category:necessary?'necessary':null,memo:'',createdAt:new Date().toISOString()},necessary?null:button.dataset.preview,true,button.dataset.rarity);}));
  }
  function setupCatGallery() {
    const host=$('#settings');if(!host||$('#catGallery'))return;
    const section=document.createElement('section');section.id='catGallery';section.className='cat-gallery';
    section.innerHTML=`<div class="cat-gallery-heading"><h3>猫一覧</h3><button id="catDiagnostics" class="link">猫素材診断</button></div><p>登録済みの演出猫をすべて閲覧できます。</p><div class="cat-gallery-grid">${window.ChokinCats.all.map(cat=>`<button class="cat-card" data-cat-id="${cat.id}" style="--cat-theme:${cat.themeColor};--cat-accent:${cat.accentColor}">${pawFallback('cat-card-fallback')}<img src="./${cat.imagePath}" alt="${cat.name}" onerror="this.hidden=true"><b>${cat.name}</b><small>${cat.rarity}</small></button>`).join('')}</div>`;
    const dialog=document.createElement('dialog');dialog.id='catDetail';dialog.className='cat-detail';dialog.innerHTML='<button class="cat-detail-close" aria-label="閉じる">×</button><div id="catDetailBody"></div>';
    document.body.append(dialog);host.insertBefore(section,host.querySelector('.data-tools'));
    section.querySelectorAll('[data-cat-id]').forEach(button=>button.addEventListener('click',()=>{const cat=window.ChokinCats.get(button.dataset.catId);$('#catDetailBody').innerHTML=`<div style="--cat-theme:${cat.themeColor};--cat-accent:${cat.accentColor}">${pawFallback('cat-detail-fallback')}<img src="./${cat.imagePath}" alt="${cat.name}" onerror="this.hidden=true"><small>${cat.rarity}</small><h3>${cat.name}</h3><p>${cat.message}</p><dl><dt>テーマ色</dt><dd><i style="background:${cat.themeColor}"></i>${cat.themeColor}</dd><dt>アクセント</dt><dd><i style="background:${cat.accentColor}"></i>${cat.accentColor}</dd></dl></div>`;dialog.showModal();}));
    dialog.querySelector('.cat-detail-close').onclick=()=>dialog.close();dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
    const diagnostic=document.createElement('dialog');diagnostic.id='catDiagnosticsDialog';diagnostic.className='cat-diagnostics-dialog';diagnostic.innerHTML='<button class="cat-detail-close" aria-label="診断を閉じる">×</button><div id="catDiagnosticsBody"></div>';document.body.append(diagnostic);
    $('#catDiagnostics').onclick=()=>{const cats=window.ChokinCats.all,images=[...section.querySelectorAll('.cat-card img')],success=images.filter(image=>image.complete&&image.naturalWidth>0).length,counts=Object.fromEntries(['NORMAL','RARE','SUPER','ULTRA','LEGEND'].map(rarity=>[rarity,cats.filter(cat=>cat.rarity===rarity).length]));$('#catDiagnosticsBody').innerHTML=`<h3>猫素材診断</h3><p>登録：${cats.length}匹<br>読込成功：${success}匹<br>読込失敗：${images.length-success}匹<br>ガチャ対象：${cats.filter(cat=>cat.gachaEnabled).length}匹<br>スロット対象：${cats.filter(cat=>cat.slotEnabled).length}匹</p><p>${Object.entries(counts).map(([rarity,count])=>`${rarity}：${count}`).join('<br>')}</p><strong>${success===images.length?'問題なし':'画像を確認してください'}</strong>`;diagnostic.showModal();};
    diagnostic.querySelector('.cat-detail-close').onclick=()=>diagnostic.close();diagnostic.addEventListener('click',event=>{if(event.target===diagnostic)diagnostic.close();});
  }
  function setupCollectionSettings(){const host=$('#settings'),tools=host?.querySelector('.data-tools');if(!tools||$('#resetCollection'))return;const guide=document.createElement('button');guide.id='showFirstGuide';guide.className='onboarding-settings-link';guide.type='button';const guideText=document.createElement('span'),guideTitle=document.createElement('b'),guideNote=document.createElement('small'),guideArrow=document.createElement('strong');guideTitle.textContent='使い方を見る';guideNote.textContent='貯金・ねこコイン・目標などの説明';guideArrow.textContent='›';guideArrow.setAttribute('aria-hidden','true');guideText.append(guideTitle,guideNote);guide.append(guideText,guideArrow);host.insertBefore(guide,tools);guide.onclick=event=>window.ChokinOnboarding?.openManual(event.currentTarget);const diagnostic=document.createElement('button');diagnostic.id='collectionDiagnostics';diagnostic.className='data-button';diagnostic.textContent='猫図鑑診断';tools.append(diagnostic);diagnostic.onclick=()=>{const result=window.ChokinCollection.getDiagnostics(),labels={empty:'初期状態',ok:'正常',repaired:'修復済み',recovered:'破損データを退避して復旧'};const dialog=$('#catDiagnosticsDialog');$('#catDiagnosticsBody').innerHTML=`<h3>猫図鑑診断</h3><p>総猫数：${result.total}匹<br>取得猫数：${result.obtained}匹<br>未取得猫数：${result.unobtained}匹<br>完成率：${result.percent}％<br>猫メダル合計：${result.totalCatMedals}枚<br>読込状態：${labels[result.loadState]||result.loadState}<br>カタログ外データ：${result.unknownCats}件<br>データ異常：${result.anomalies}件</p><strong>${result.loadState==='recovered'?'元データを退避して安全に復旧しました':'診断ではデータを変更していません'}</strong>`;dialog.showModal();};const button=document.createElement('button');button.id='resetCollection';button.className='data-button danger-outline';button.textContent='猫図鑑をリセット';tools.append(button);button.onclick=()=>{if(!confirm('猫図鑑の取得状況と猫メダルをリセットしますか？'))return;if(!confirm('取得した猫、初取得日時、登場回数、猫メダルがすべて消去されます。本当にリセットしますか？'))return;window.ChokinCollection.reset();render();void inspectCatLifeActivation();alert('猫図鑑をリセットしました。');};}
  function setupCoinSettings(){const tools=$('#settings')?.querySelector('.data-tools');if(!tools||$('#resetCatCoins'))return;const button=document.createElement('button');button.id='resetCatCoins';button.className='data-button danger-outline';button.textContent='ねこコインをリセット';tools.append(button);button.onclick=()=>{if(!confirm('ねこコインの残高と獲得・使用履歴をリセットしますか？'))return;if(!confirm('この操作は元に戻せません。本当にリセットしますか？'))return;window.ChokinCoins.reset();render();alert('ねこコインをリセットしました。');};}
  function setupPwaSupport(){const host=$('#settings'),tools=host?.querySelector('.data-tools');if(!tools||$('#pwaDiagnostics'))return;const install=document.createElement('button');install.className='data-button';install.textContent='スマホのホーム画面に追加';tools.append(install);const diagnostic=document.createElement('button');diagnostic.id='pwaDiagnostics';diagnostic.className='data-button';diagnostic.textContent='PWA・公開診断';tools.append(diagnostic);const dialog=document.createElement('dialog');dialog.className='cat-diagnostics-dialog';dialog.innerHTML='<button class="cat-detail-close" aria-label="閉じる">×</button><div id="pwaDiagnosticsBody"></div>';document.body.append(dialog);const close=()=>dialog.close();dialog.querySelector('.cat-detail-close').onclick=close;dialog.addEventListener('click',event=>{if(event.target===dialog)close();});install.onclick=()=>{$('#pwaDiagnosticsBody').innerHTML='<h3>スマホのホーム画面に追加</h3><p><b>Android</b><br>Chromeのメニュー → ホーム画面に追加 → インストール</p><p><b>iPhone</b><br>Safariで開く → 共有 → ホーム画面に追加</p><small>OSやブラウザにより表示名が異なる場合があります。</small>';dialog.showModal();};diagnostic.onclick=async()=>{let registration=null;try{registration=await navigator.serviceWorker?.getRegistration();}catch{}const images=[...document.querySelectorAll('#catGallery img')],loaded=images.filter(image=>image.complete&&image.naturalWidth>0).length,manifest=document.querySelector('link[rel="manifest"]');$('#pwaDiagnosticsBody').innerHTML=`<h3>PWA・公開診断</h3><p>現在のURL：${escapeHtml(location.href)}<br>HTTPS：${location.protocol==='https:'?'はい':'いいえ'}<br>localhost：${['localhost','127.0.0.1'].includes(location.hostname)?'はい':'いいえ'}<br>Service Worker対応：${'serviceWorker' in navigator?'はい':'いいえ'}<br>登録状態：${registration?.active?.state||registration?.waiting?.state||registration?.installing?.state||'未登録'}<br>制御状態：${navigator.serviceWorker?.controller?'制御中':'未制御'}<br>Manifest URL：${escapeHtml(manifest?new URL(manifest.href,document.baseURI).href:'なし')}<br>standalone：${matchMedia('(display-mode: standalone)').matches?'はい':'いいえ'}<br>通信状態：${navigator.onLine?'オンライン':'オフライン'}<br>猫画像：${loaded} / ${images.length}<br>アプリ：${escapeHtml(RELEASE_VERSION)}</p><strong>診断ではデータを変更していません</strong>`;dialog.showModal();};}
  function showUpdate(registration){if($('#pwaUpdate'))return;const notice=document.createElement('div');notice.id='pwaUpdate';notice.className='pwa-update';notice.innerHTML='<span>新しいバージョンがあります</span><button>更新する</button>';notice.hidden=$('#onboardingDialog')?.open===true||$('#dailyNoteDialog')?.open===true||$('#dailyNoteDeleteDialog')?.open===true;document.body.append(notice);notice.querySelector('button').onclick=()=>{window.__pwaRefreshing=true;registration.waiting?.postMessage({type:'SKIP_WAITING'});};}
  async function setupPwaRegistration(){if(!('serviceWorker' in navigator))return;try{const registration=await navigator.serviceWorker.register('./service-worker.js',{scope:'./'});if(registration.waiting)showUpdate(registration);registration.addEventListener('updatefound',()=>{const worker=registration.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)showUpdate(registration);});});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(window.__pwaRefreshing)location.reload();});}catch(error){console.warn('Service Workerを登録できませんでした。',error);}}
  $('#entryForm').addEventListener('submit',async e=>{e.preventDefault();if(quickLocked||undoBusy)return;const amount=Math.floor(Number($('#amount').value));if(!Number.isFinite(amount)||amount<=0){$('#amount').setCustomValidity('1円以上の金額を入力してください。');$('#amount').reportValidity();return;}$('#amount').setCustomValidity('');quickLocked=true;const entry={id:crypto.randomUUID?.()||`${Date.now()}-${Math.random()}`,type:formMode,amount,category:formMode==='spend'?$('#category').value:null,memo:$('#memo').value.trim(),createdAt:new Date().toISOString()};await recordEntry(entry,'記録を保存できませんでした');});
  document.addEventListener('click', e=>{ const nav=e.target.closest('[data-nav]'); if(nav) navigate(nav.dataset.nav); const open=e.target.closest('[data-open]'); if(open) openForm(open.dataset.open); const quick=e.target.closest('[data-quick]'); if(quick) quickSave(Number(quick.dataset.quick)); const del=e.target.closest('[data-delete]'); if(del){deletingEntry=state.entries.find(entry=>entry.id===del.dataset.delete); if(deletingEntry)$('#deleteDialog').showModal();} const filter=e.target.closest('[data-collection-filter]');if(filter){collectionFilter=filter.dataset.collectionFilter;renderCollection();}const collectionCat=e.target.closest('[data-collection-cat]');if(collectionCat)openCollectionDetail(collectionCat.dataset.collectionCat);if(e.target.matches('[data-tip]')){const t=$('#tip');t.textContent=e.target.dataset.tip;t.style.display='block';setTimeout(()=>t.style.display='none',3500);} });
  $('#closeEvent').onclick=()=>closeEvent({dismissSaveUndo:true}); $('#skipEvent').onclick=()=>capsuleGachaSession?capsuleGachaSession.skip():closeEvent(); $('#revenge').onclick=()=>{ closeEvent(); openForm('save', revengeAmount); };
  $('#catGacha').onclick=startCatGacha;
  $('#confirmDelete').onclick=async()=>{if(!deletingEntry)return;try{const changed=await persistMainIntent({type:'delete',expected:deletingEntry});render();if(changed)window.ChokinBadges.evaluate();}catch(error){reportMainSaveFailure(error,'記録を削除できませんでした');}};
  $('#undoQuick').onclick=undoSave;
  ['sound','vibration','effects'].forEach(k=> $(`#${k}`).addEventListener('change',async e=>{const value=e.target.checked;try{const changed=await persistMainIntent({type:'setting',key:k,value,expected:!value});e.target.checked=state.settings[k];if(changed&&k==='effects'){window.ChokinSavingsGoal.renderHome();if($('#goal')?.classList.contains('active'))window.ChokinSavingsGoal.renderDetail();}}catch(error){e.target.checked=state.settings[k];reportMainSaveFailure(error,'設定を保存できませんでした');}}));
  $('#exportBackup').onclick = exportBackup;
  $('#clearEntries').onclick = async () => { const expected=state.entries; if (!confirm('すべての貯金・出費記録を削除しますか？')) return; if (!confirm('この操作は元に戻せません。本当に削除しますか？')) return; try{const changed=await persistMainIntent({type:'clear',expected});render();if(changed){window.ChokinBadges.evaluate();alert('すべての記録を削除しました。');}}catch(error){reportMainSaveFailure(error,'記録を削除できませんでした');} };
  $('#calendarPrev').onclick=()=>shiftCalendarMonth(-1); $('#calendarNext').onclick=()=>shiftCalendarMonth(1); $('#calendarToday').onclick=showCurrentCalendarMonth;
  $('#calendarGrid').addEventListener('click',event=>{const day=event.target.closest('[data-calendar-day]');if(day)openCalendarDay(Number(day.dataset.calendarDay));});
  $('#calendarDayDetail .calendar-detail-close').onclick=()=>$('#calendarDayDetail').close(); $('#calendarDayDetail').addEventListener('click',event=>{if(event.target===$('#calendarDayDetail'))$('#calendarDayDetail').close();});
  $('#collectionDetail .cat-detail-close').onclick=()=>$('#collectionDetail').close();$('#collectionDetail').addEventListener('click',event=>{if(event.target===$('#collectionDetail'))$('#collectionDetail').close();});
  if(document.readyState==='complete')void setupPwaRegistration();else window.addEventListener('load',setupPwaRegistration,{once:true});
  document.querySelector('.app-version').textContent = `アプリバージョン：${RELEASE_VERSION}`;
  const welcomeCoinGranted=window.ChokinCoins.grantWelcome();load(); window.ChokinGoalHistory.setup({navigate}); window.ChokinSavingsGoal.setup({getEntries:()=>state.entries,getSettings:()=>state.settings,navigate}); window.ChokinBadges.setup({getEntries:()=>state.entries,getSettings:()=>state.settings,navigate}); window.ChokinRestorePreview.setup({normalizeMainData:normalizeMainBackupData,inspectCatLife:inspectCatLifeBackup,captureBaseline:captureRestoreBaseline,applyCandidate:applyRestoreCandidate,onRestored:finishRestore}); setupQuickSettings(); setupEffectPreview(); setupCatGallery(); setupCollectionSettings(); setupCoinSettings(); setupPwaSupport(); setupCatLifeActivation(); setupCatLifeViewer(); setupFinancialActivation(); setupGoalProgressionActivation(); window.ChokinDailyNotes.setup({renderCoins,renderCalendar,reopenCalendarDay:key=>{const [year,month,day]=key.split('-').map(Number);calendarYear=year;calendarMonth=month-1;openCalendarDay(day);}}); render();scheduleCoinDayRefresh();const onboardingReady=window.ChokinOnboarding?.init?.()||Promise.resolve(false);Promise.resolve(onboardingReady).finally(()=>{void inspectCatLifeActivation();void processGoalProgression().finally(()=>processDailyCatLifeEvent());if(welcomeCoinGranted)setTimeout(showWelcomeCoin,300);});window.ChokinBadges.evaluate();
})();
