// ==UserScript==
// @name         Tribal Wars Multi-Planner (v9.42 - .content 20:1 Protection Check)
// @namespace    https://github.com/
// @version      9.42
// @match        https://*.tribalwars.net/game.php*
// @match        https://*.voynamisli.ru/game.php*
// @match        https://*.plemiona.pl/game.php*
// @match        https://*.vojnaplemion.cz/game.php*
// @match        https://*.divokekmeny.sk/game.php*
// @match        https://*.haborukornei.hu/game.php*
// @match        https://*.tribalwars.com.es/game.php*
// @match        https://*.tribalwars.com.pt/game.php*
// @match        https://*.tribalwars.com.br/game.php*
// @match        https://*.tribalwars.fr/game.php*
// @match        https://*.tw.kanalmuka.com/game.php*
// @grant        none
// ==/UserScript==

(function(){
    if(typeof game_data==='undefined'||(game_data.screen!=='overview_villages')){
        alert("Откройте 'Обзор деревень' (вкладка Войска)");
        return;
    }
    let p=$('#twSnipe');
    if(p.length){p.toggle();return;}

    let srvDate='30.08.2026';
    let urlParams = new URLSearchParams(window.location.search);
    let sitterParam = urlParams.get('t') ? 't=' + urlParams.get('t') + '&' : '';

    let cachedData = {};
    try {
        cachedData = JSON.parse(localStorage.getItem('twSnipeCache') || '{}');
    } catch(e){}

    window.twSavedRoutes = cachedData.savedRoutes || [];
    window.lastCalculatedRoutes = cachedData.lastCalculatedRoutes || [];
    let isMobileMode = cachedData.mobileMode !== undefined ? cachedData.mobileMode : false;
    let hasArchers = cachedData.hasArchers !== undefined ? cachedData.hasArchers : false;
    let calcWithYards = cachedData.calcWithYards !== undefined ? cachedData.calcWithYards : true;
    let calcWithOffs = cachedData.calcWithOffs !== undefined ? cachedData.calcWithOffs : true;
    let timeOffsetHours = cachedData.timeOffsetHours !== undefined ? parseFloat(cachedData.timeOffsetHours) : 0;

    window.twWorldPlayers = window.twWorldPlayers || null;
    window.twWorldVillages = window.twWorldVillages || null;
    window.twWorldPlayerPoints = window.twWorldPlayerPoints || null;

    function getPanelStyles(mobile) {
        if (mobile) {
            return {
                position:'fixed', top:'10px', left:'50%', transform:'translateX(-50%)', right:'auto', bottom:'auto',
                zIndex:999999, background:'#fcf8f2', border:'1px solid #d4c4a8', borderRadius:'8px',
                boxShadow:'0 5px 15px rgba(0,0,0,0.3)', padding:'8px', width:'95vw', maxWidth:'500px',
                minWidth:'300px', height:'88vh', minHeight:'300px', overflow:'auto',
                fontFamily:'-apple-system, BlinkMacSystemFont, sans-serif', color:'#2c2c2c'
            };
        }
        return {
            position:'fixed', top:'40px', right:'20px', left:'auto', bottom:'auto', transform:'none',
            zIndex:999999, background:'#fcf8f2', border:'1px solid #d4c4a8', borderRadius:'10px',
            boxShadow:'0 10px 25px rgba(0,0,0,0.2)', padding:'12px', width:'820px',
            minWidth:'400px', height:'90vh', minHeight:'300px', overflow:'auto',
            fontFamily:'-apple-system, BlinkMacSystemFont, sans-serif', color:'#2c2c2c'
        };
    }

    p=$('<div>').attr('id','twSnipe').css(getPanelStyles(isMobileMode)).html(
        '<div id="twSnipeHeader" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;border-bottom:2px solid #e6d8c3;padding-bottom:4px;cursor:move;user-select:none;">'+
        '<h3 style="margin:0;color:#6b3400;font-size:13px;font-weight:700;">⚔️ Мульти-Планировщик v9.42 (Проверка .content 20:1) (<span id="modeTitleLbl">'+(isMobileMode?'МОБИЛЬНЫЙ':'PRO')+'</span>)</h3>'+
        '<div style="display:flex;align-items:center;gap:8px;">'+
        '<label style="font-size:10px;color:#592c00;font-weight:bold;cursor:pointer;"><input type="checkbox" id="mobileModeToggle" '+(isMobileMode?'checked':'')+'> 📱 Мобил.</label>'+
        '<span onclick="$(\'#twSnipe\').hide()" style="cursor:pointer;color:#8c7355;font-size:16px;font-weight:bold;padding:0 4px;" title="Закрыть">&times;</span>'+
        '</div>'+
        '</div>'+

        '<div style="display:flex;justify-content:space-between;align-items:center;background:#f3eadb;padding:5px 8px;border-radius:5px;border:1px solid #e3d2bd;margin-bottom:6px;">'+
        '<div style="font-size:10px;color:#592c00;font-weight:600;">🕒 Время сервера: <span id="serverClockDisplay" style="font-weight:bold;color:#b22222;font-family:monospace;font-size:11px;">00:00:00</span></div>'+
        '<div style="display:flex;align-items:center;gap:4px;">'+
        '<label for="timeOffsetInput" style="font-size:9px;font-weight:600;color:#592c00;">Коррекция (ч):</label>'+
        '<button id="offsetMinus" style="background:#8a4500;color:#fff;border:none;width:18px;height:18px;font-size:10px;cursor:pointer;border-radius:3px;font-weight:bold;display:flex;align-items:center;justify-content:center;">-</button>'+
        '<input type="number" id="timeOffsetInput" value="'+timeOffsetHours+'" min="-12" max="12" step="1" style="width:36px;font-size:10px;text-align:center;padding:1px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '<button id="offsetPlus" style="background:#8a4500;color:#fff;border:none;width:18px;height:18px;font-size:10px;cursor:pointer;border-radius:3px;font-weight:bold;display:flex;align-items:center;justify-content:center;">+</button>'+
        '</div>'+
        '</div>'+

        '<div style="background:#e9f5e9;border:1px solid #81c784;padding:6px 8px;border-radius:5px;margin-bottom:6px;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">'+
        '<b style="font-size:10px;color:#1b5e20;">⚖️ Фильтр соотношения / проверки (Источник ➔ Цель):</b>'+
        '<label style="font-size:9px;color:#1b5e20;cursor:pointer;font-weight:bold;"><input type="checkbox" id="ratioFilterToggle" style="margin-right:3px;"> Жёсткий отсев по карте</label>'+
        '</div>'+
        '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">'+
        '<select id="twRatioMode" style="font-size:9px;padding:2px;border:1px solid #81c784;border-radius:3px;background:#fff;">'+
        '<option value="fog">Туман (не резать заранее, проверка Площадью)</option>'+
        '<option value="20_1">20 к 1 (Стандарт)</option>'+
        '<option value="casual">Казуал (±% от очков)</option>'+
        '<option value="custom">Свой коэфф. (X к 1)</option>'+
        '<option value="off">Без лимита</option>'+
        '</select>'+
        '<div id="twCustomRatioBox" style="display:none;align-items:center;gap:3px;font-size:9px;">Коэфф: <input type="number" id="twCustomRatioVal" value="20" min="1" max="100" style="width:35px;font-size:9px;text-align:center;"></div>'+
        '<div id="twCasualPctBox" style="display:none;align-items:center;gap:3px;font-size:9px;">±%: <input type="number" id="twCasualPctVal" value="20" min="1" max="100" style="width:35px;font-size:9px;text-align:center;"></div>'+
        '<button id="verifyPlaceBtn" style="background:#1565c0;color:#fff;border:none;padding:2px 6px;font-size:9px;cursor:pointer;border-radius:3px;font-weight:600;">🔍 Проверить Площадь</button>'+
        '<span id="placeVerifyStatus" style="font-size:9px;color:#1b5e20;"></span>'+
        '</div>'+
        '</div>'+

        '<div class="row-speed-attacks" style="display:flex;gap:5px;margin-bottom:6px;flex-wrap:wrap;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:4px;background:#f3eadb;padding:4px 6px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<label for="worldSpeed" style="font-size:9px;font-weight:700;color:#592c00;">Скорость:</label>'+
        '<input type="number" id="worldSpeed" value="1.0" min="0.1" max="10" step="0.1" style="width:38px;font-size:9px;text-align:center;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '</div>'+
        '<div style="flex:1;display:flex;justify-content:space-between;align-items:center;gap:4px;background:#f7ead7;padding:4px 6px;border-radius:5px;border:1px solid #d4b483;">'+
        '<span style="font-size:9px;font-weight:700;color:#8a4500;">👑 Дворы:</span>'+
        '<label for="yardsAttacksPerTarget" style="font-size:9px;color:#592c00;">На цель:</label>'+
        '<input type="number" id="yardsAttacksPerTarget" value="1" min="1" max="50" style="width:32px;font-size:9px;text-align:center;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '<label for="maxYardsAttacksPerSource" style="font-size:9px;color:#592c00;">С ист.:</label>'+
        '<input type="number" id="maxYardsAttacksPerSource" value="1" min="1" max="50" style="width:32px;font-size:9px;text-align:center;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '</div>'+
        '<div style="flex:1;display:flex;justify-content:space-between;align-items:center;gap:4px;background:#eaf4ea;padding:4px 6px;border-radius:5px;border:1px solid #a5d6a7;">'+
        '<span style="font-size:9px;font-weight:700;color:#2e7d32;">⚔️ Офф:</span>'+
        '<label for="snipeAttacksPerTarget" style="font-size:9px;color:#1b5e20;">На цель:</label>'+
        '<input type="number" id="snipeAttacksPerTarget" value="3" min="1" max="50" style="width:32px;font-size:9px;text-align:center;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '<label for="maxAttacksPerSource" style="font-size:9px;color:#1b5e20;">С ист.:</label>'+
        '<input type="number" id="maxAttacksPerSource" value="1" min="1" max="50" style="width:32px;font-size:9px;text-align:center;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '</div>'+
        '</div>'+

        '<div style="margin-bottom:6px;"><b style="font-size:10px;color:#4a3b2c;">🎯 Цели (общий список):</b><br><textarea id="targetsCoord" placeholder="512|505..." style="width:100%;height:38px;box-sizing:border-box;font-size:10px;padding:3px;border:1px solid #c7b299;border-radius:3px;background:#fff;"></textarea></div>'+

        '<div style="display:flex;gap:6px;margin-bottom:6px;">'+
        '<div style="flex:1;"><b style="font-size:10px;color:#4a3b2c;">🏰 Источники дворов:</b><br><textarea id="yardsSource" placeholder="513|425..." style="width:100%;height:35px;box-sizing:border-box;font-size:10px;padding:3px;border:1px solid #c7b299;border-radius:3px;background:#fff;"></textarea></div>'+
        '<div style="flex:1;"><b style="font-size:10px;color:#4a3b2c;">⚔️ Источники оффа (Свои по никам):</b><br><textarea id="offsSource" placeholder="513|425..." style="width:100%;height:35px;box-sizing:border-box;font-size:10px;padding:3px;border:1px solid #c7b299;border-radius:3px;background:#fff;"></textarea></div>'+
        '</div>'+

        '<div style="display:flex;gap:6px;margin-bottom:6px;">'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:9px;color:#592c00;">🏰 Распределение дворов:</b>'+
        '<button id="copyYardAllocBtn" style="background:#8a4500;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '<textarea id="yardAllocExport" style="width:100%;height:35px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="[saiz] Двор ➔ Цель..."></textarea>'+
        '</div>'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:9px;color:#b71c1c;">🚫 Нет пары / Вне плана (<span id="unplannedCount">0</span>):</b>'+
        '<button id="copyUnplannedBtn" style="background:#b71c1c;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '<textarea id="unplannedExport" style="width:100%;height:35px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="Цели без пары по очкам или под защитой 20:1..."></textarea>'+
        '</div>'+
        '</div>'+

        '<div style="display:flex;gap:6px;margin-bottom:6px;">'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<b style="font-size:9px;color:#592c00;">👑 Приход дворов:</b><div style="display:flex;gap:4px;margin-top:2px;">'+
        '<input type="text" id="yardsTime" value="15:00:00" placeholder="ЧЧ:ММ:СС" style="flex:2;font-size:9px;text-align:center;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '<input type="text" id="yardsDate" value="'+srvDate+'" placeholder="ДД.ММ.ГГ" style="flex:2;font-size:9px;text-align:center;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '</div></div>'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<b style="font-size:9px;color:#592c00;">⚔️ Приход оффов:</b><div style="display:flex;gap:4px;margin-top:2px;">'+
        '<input type="text" id="offsTime" value="14:55:00" placeholder="ЧЧ:ММ:СС" style="flex:2;font-size:9px;text-align:center;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '<input type="text" id="offsDate" value="'+srvDate+'" placeholder="ДД.ММ.ГГ" style="flex:2;font-size:9px;text-align:center;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '</div></div>'+
        '</div>'+

        '<div style="display:flex;gap:6px;margin-bottom:6px;">'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;display:flex;gap:4px;">'+
        '<div style="flex:1;"><b style="font-size:9px;color:#592c00;">Юнит двора:</b><select id="yardsUnit" style="width:100%;font-size:9px;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;margin-top:1px;"></select></div>'+
        '<div style="flex:1;"><b style="font-size:9px;color:#592c00;">Тип двора:</b><select id="yardsType" style="width:100%;font-size:9px;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;margin-top:1px;"><option value="1 двор">1 двор</option><option value="2 двора">2 двора</option><option value="3 двора">3 двора</option><option value="4 двора">4 двора</option><option value="5 дворов">5 дворов</option><option value="Снайп">Снайп</option></select></div>'+
        '</div>'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;display:flex;gap:4px;">'+
        '<div style="flex:1;"><b style="font-size:9px;color:#592c00;">Юнит оффа:</b><select id="offsUnit" style="width:100%;font-size:9px;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;margin-top:1px;"></select></div>'+
        '<div style="flex:1;"><b style="font-size:9px;color:#592c00;">Тип оффа:</b><select id="offsType" style="width:100%;font-size:9px;padding:2px;border:1px solid #c7b299;border-radius:3px;background:#fff;margin-top:1px;"><option value="Атака">Атака</option><option value="Раскатка">Раскатка</option><option value="Спам">Спам</option></select></div>'+
        '</div>'+
        '</div>'+

        '<div style="display:flex;gap:6px;margin-bottom:6px;">'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="font-size:9px;font-weight:600;color:#592c00;margin-bottom:2px;text-align:center;">Мин. шаблон дворов:</div>'+
        '<div id="yardsTemplateGrid" style="display:grid;grid-template-columns:repeat(5,1fr);gap:2px;font-size:8px;text-align:center;"></div>'+
        '</div>'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="font-size:9px;font-weight:600;color:#592c00;margin-bottom:2px;text-align:center;">Мин. шаблон оффов:</div>'+
        '<div id="offsTemplateGrid" style="display:grid;grid-template-columns:repeat(5,1fr);gap:2px;font-size:8px;text-align:center;"></div>'+
        '</div>'+
        '</div>'+

        '<div style="margin-bottom:6px;background:#f3eadb;padding:6px 8px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;gap:10px;margin-bottom:4px;">'+
        '<div style="flex:1;display:flex;align-items:center;justify-content:space-between;">'+
        '<div><input type="checkbox" id="maxTravelTimeToggle" style="margin-right:3px;cursor:pointer;"><label for="maxTravelTimeToggle" style="font-size:9px;font-weight:600;color:#592c00;cursor:pointer;">Макс. ч. пути (дворы):</label></div>'+
        '<input type="number" id="maxTravelHours" value="34" min="1" max="999" style="width:40px;font-size:9px;text-align:center;padding:1px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '</div>'+
        '<div style="flex:1;display:flex;align-items:center;justify-content:space-between;">'+
        '<div><input type="checkbox" id="maxOffsTravelTimeToggle" style="margin-right:3px;cursor:pointer;"><label for="maxOffsTravelTimeToggle" style="font-size:9px;font-weight:600;color:#2e7d32;cursor:pointer;">Макс. ч. пути (офф):</label></div>'+
        '<input type="number" id="maxOffsTravelHours" value="34" min="1" max="999" style="width:40px;font-size:9px;text-align:center;padding:1px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '</div>'+
        '</div>'+

        '<div style="display:flex;gap:10px;margin-bottom:4px;border-top:1px dashed #d9c7ad;padding-top:4px;">'+
        '<div style="flex:1;display:flex;align-items:center;justify-content:space-between;">'+
        '<div><input type="checkbox" id="minBdYardsToggle" style="margin-right:3px;cursor:pointer;"><label for="minBdYardsToggle" style="font-size:9px;font-weight:600;color:#8a4500;cursor:pointer;">Мин. БД % (дворы):</label></div>'+
        '<input type="number" id="minBdYardsVal" value="50" min="30" max="100" style="width:40px;font-size:9px;text-align:center;padding:1px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '</div>'+
        '<div style="flex:1;display:flex;align-items:center;justify-content:space-between;">'+
        '<div><input type="checkbox" id="minBdOffsToggle" style="margin-right:3px;cursor:pointer;"><label for="minBdOffsToggle" style="font-size:9px;font-weight:600;color:#2e7d32;cursor:pointer;">Мин. БД % (офф):</label></div>'+
        '<input type="number" id="minBdOffsVal" value="50" min="30" max="100" style="width:40px;font-size:9px;text-align:center;padding:1px;border:1px solid #c7b299;border-radius:3px;background:#fff;">'+
        '</div>'+
        '</div>'+

        '<div style="display:flex;align-items:center;gap:4px;font-size:9px;">'+
        '<input type="checkbox" id="noNightSend" checked style="cursor:pointer;"><label for="noNightSend" style="font-weight:600;color:#592c00;cursor:pointer;">Без ночи</label>'+
        '<span>с</span> <input type="text" id="nightStart" value="00:00" style="width:34px;text-align:center;font-size:9px;padding:1px;border:1px solid #c7b299;border-radius:2px;background:#fff;">'+
        '<span>до</span> <input type="text" id="nightEnd" value="06:00" style="width:34px;text-align:center;font-size:9px;padding:1px;border:1px solid #c7b299;border-radius:2px;background:#fff;">'+
        '</div>'+
        '</div>'+

        '<div style="margin-bottom:6px;display:flex;flex-wrap:wrap;gap:8px;background:#ede1cc;padding:5px 8px;border-radius:5px;border:1px solid #d9c7ad;align-items:center;">'+
        '<div style="display:flex;align-items:center;"><input type="checkbox" id="calcWithYardsToggle" '+(calcWithYards?'checked':'')+ ' style="margin-right:4px;cursor:pointer;"><label for="calcWithYardsToggle" style="font-size:9px;font-weight:700;color:#8a4500;cursor:pointer;">👑 С дворами</label></div>'+
        '<div style="display:flex;align-items:center;"><input type="checkbox" id="calcWithOffsToggle" '+(calcWithOffs?'checked':'')+ ' style="margin-right:4px;cursor:pointer;"><label for="calcWithOffsToggle" style="font-size:9px;font-weight:700;color:#2e7d32;cursor:pointer;">⚔️ С оффом</label></div>'+
        '<div style="display:flex;align-items:center;"><input type="checkbox" id="skipAlreadySavedSources" checked style="margin-right:4px;cursor:pointer;"><label for="skipAlreadySavedSources" style="font-size:9px;font-weight:600;color:#592c00;cursor:pointer;">🚫 Без дублей источников</label></div>'+
        '<div style="display:flex;align-items:center;"><input type="checkbox" id="worldArchersToggle" '+(hasArchers?'checked':'')+ ' style="margin-right:4px;cursor:pointer;"><label for="worldArchersToggle" style="font-size:9px;font-weight:600;color:#592c00;cursor:pointer;">🏹 Луки</label></div>'+
        '<div style="display:flex;align-items:center;"><input type="checkbox" id="snipeCoordMode" style="margin-right:4px;cursor:pointer;"><label for="snipeCoordMode" style="font-size:9px;font-weight:600;color:#592c00;cursor:pointer;">Строго по списку</label></div>'+
        '<div style="display:flex;align-items:center;"><input type="checkbox" id="uniqueTargetsToggle" checked style="margin-right:4px;cursor:pointer;"><label for="uniqueTargetsToggle" style="font-size:9px;font-weight:600;color:#592c00;cursor:pointer;">Без дублей целей</label></div>'+
        '</div>'+

        '<div style="display:flex;gap:5px;margin-bottom:6px;">'+
        '<button id="calcYardsBtn" style="flex:1;background:linear-gradient(to bottom, #8a4500, #6b3400);color:#fff;border:none;padding:6px;font-weight:bold;cursor:pointer;font-size:9px;border-radius:4px;">👑 Этап 1: Распределить дворы</button>'+
        '<button id="calcOffsBtn" style="flex:1;background:linear-gradient(to bottom, #2e7d32, #1b5e20);color:#fff;border:none;padding:6px;font-weight:bold;cursor:pointer;font-size:9px;border-radius:4px;">⚔️ Этап 2: Распределить офф</button>'+
        '<button id="clearCacheBtn" style="background:linear-gradient(to bottom, #c62828, #b71c1c);color:#fff;border:none;padding:6px;font-weight:bold;cursor:pointer;font-size:9px;border-radius:4px;" title="Сбросить все">🗑️ Сброс</button>'+
        '</div>'+

        '<div id="resultsBlockContainer" style="display:flex;gap:6px;margin-bottom:6px;">'+
        '<div style="flex:1;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:10px;color:#592c00;">Найденные:</b>'+
        '<button id="clearCalculatedBtn" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Очистить</button>'+
        '</div>'+
        '<div id="snipeSt" style="font-size:10px;background:#fff;padding:5px;border:1px solid #d4c4a8;border-radius:4px;height:120px;overflow-y:auto;">Выберите этап расчета.</div>'+
        '</div>'+
        '<div style="flex:1;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:10px;color:#592c00;">Сохран (<span id="savedCount">0</span>):</b>'+
        '<div>'+
        '<button id="saveAllRoutes" style="background:#2e7d32;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;margin-right:2px;">Всё</button>'+
        '<button id="clearAllSaved" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Очистить</button>'+
        '</div>'+
        '</div>'+
        '<div id="savedListContainer" style="font-size:10px;background:#fff;padding:5px;border:1px solid #d4c4a8;border-radius:4px;height:120px;overflow-y:auto;">Пока пусто.</div>'+
        '</div>'+
        '</div>'+

        '<div style="display:flex;gap:6px;margin-bottom:6px;">'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:9px;color:#2e7d32;">📦 Неиспользованный офф (<span id="reserveCount">0</span>):</b>'+
        '<button id="copyReserveBtn" style="background:#2e7d32;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '<textarea id="reserveOffsExport" style="width:100%;height:32px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="Остаток оффов..."></textarea>'+
        '</div>'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:9px;color:#b71c1c;">🚫 Не подошли по времени/БД (<span id="unfitCount">0</span>):</b>'+
        '<button id="copyUnfitCoordsBtn" style="background:#b71c1c;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '<textarea id="unfitCoordsExport" style="width:100%;height:32px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="Превысившие лимит времени или низкий БД..."></textarea>'+
        '</div>'+
        '</div>'+

        '<div style="display:flex;gap:6px;">'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:9px;color:#592c00;">BB-код:</b>'+
        '<button id="copyExportBtn" style="background:#8a4500;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '<textarea id="snipeExport" style="width:100%;height:32px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="BB-код..."></textarea>'+
        '</div>'+
        '<div style="flex:1;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:9px;color:#8a4500;">🏰 Неиспользованные дворы (<span id="unplannedYardsCount">0</span>):</b>'+
        '<button id="copyUnplannedYardsBtn" style="background:#8a4500;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '<textarea id="unplannedYardsExport" style="width:100%;height:32px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="Координата — причина..."></textarea>'+
        '</div>'+
        '</div>'
    );
    $('body').append(p);

    function syncCounter(textareaId, counterId) {
        let lines = ($(textareaId).val() || '').split('\n').map(s => s.trim()).filter(Boolean);
        $(counterId).text(lines.length);
    }

    function updateServerClock() {
        let offsetH = parseFloat($('#timeOffsetInput').val()) || 0;
        let now = new Date();
        let adjustedTime = new Date(now.getTime() + (offsetH * 3600000));
        let hh = String(adjustedTime.getUTCHours()).padStart(2, '0');
        let mm = String(adjustedTime.getUTCMinutes()).padStart(2, '0');
        let ss = String(adjustedTime.getUTCSeconds()).padStart(2, '0');
        $('#serverClockDisplay').text(hh + ':' + mm + ':' + ss);
    }
    setInterval(updateServerClock, 1000);
    updateServerClock();

    $('#offsetPlus').click(function(){
        let val = parseFloat($('#timeOffsetInput').val()) || 0;
        if(val < 12) { $('#timeOffsetInput').val(val + 1).trigger('change'); }
    });
    $('#offsetMinus').click(function(){
        let val = parseFloat($('#timeOffsetInput').val()) || 0;
        if(val > -12) { $('#timeOffsetInput').val(val - 1).trigger('change'); }
    });

    $('#twRatioMode').change(function(){
        let val = $(this).val();
        $('#twCustomRatioBox').toggle(val === 'custom');
        $('#twCasualPctBox').toggle(val === 'casual');
        saveStateToCache();
    });

    let unitsConfigWithoutArchers = [
        {key: 'spear', name: 'Копье (18 мин)', short: 'Коп', speed: 18},
        {key: 'sword', name: 'Меч (22 мин)', short: 'Меч', speed: 22},
        {key: 'axe', name: 'Топор (18 мин)', short: 'Топ', speed: 18},
        {key: 'spy', name: 'Лазутчик (9 мин)', short: 'Разв', speed: 9},
        {key: 'light', name: 'ЛК (10 мин)', short: 'ЛК', speed: 10},
        {key: 'heavy', name: 'ТК (11 мин)', short: 'ТК', speed: 11},
        {key: 'ram', name: 'Таран (30 мин)', short: 'Таран', speed: 30},
        {key: 'catapult', name: 'Катапульта (30 мин)', short: 'Ката', speed: 30},
        {key: 'knight', name: 'Паладин (10 мин)', short: 'Пал', speed: 10},
        {key: 'snob', name: 'Дворянин (35 мин)', short: 'Двор', speed: 35}
    ];

    let unitsConfigWithArchers = [
        {key: 'spear', name: 'Копье (18 мин)', short: 'Коп', speed: 18},
        {key: 'sword', name: 'Меч (22 мин)', short: 'Меч', speed: 22},
        {key: 'axe', name: 'Топор (18 мин)', short: 'Топ', speed: 18},
        {key: 'archer', name: 'Лучник (18 мин)', short: 'Лук', speed: 18},
        {key: 'spy', name: 'Лазутчик (9 мин)', short: 'Разв', speed: 9},
        {key: 'light', name: 'ЛК (10 мин)', short: 'ЛК', speed: 10},
        {key: 'marcher', name: 'Кавалерист лучник (10 мин)', short: 'КЛ', speed: 10},
        {key: 'heavy', name: 'ТК (11 мин)', short: 'ТК', speed: 11},
        {key: 'ram', name: 'Таран (30 мин)', short: 'Таран', speed: 30},
        {key: 'catapult', name: 'Катапульта (30 мин)', short: 'Ката', speed: 30},
        {key: 'knight', name: 'Паладин (10 мин)', short: 'Пал', speed: 10},
        {key: 'snob', name: 'Дворянин (35 мин)', short: 'Двор', speed: 35}
    ];

    function rebuildDynamicUI() {
        let curYardsUnit = $('#yardsUnit').val() || 'snob';
        let curOffsUnit = $('#offsUnit').val() || 'axe';
        let currentArchers = $('#worldArchersToggle').is(':checked');
        let cfg = currentArchers ? unitsConfigWithArchers : unitsConfigWithoutArchers;

        let ySelect = $('#yardsUnit'), oSelect = $('#offsUnit');
        ySelect.empty(); oSelect.empty();
        cfg.forEach(u => {
            ySelect.append('<option value="'+u.key+'">'+u.name+'</option>');
            oSelect.append('<option value="'+u.key+'">'+u.name+'</option>');
        });
        ySelect.val(curYardsUnit);
        oSelect.val(curOffsUnit);

        let yGrid = $('#yardsTemplateGrid'), oGrid = $('#offsTemplateGrid');
        yGrid.empty(); oGrid.empty();

        cfg.forEach(u => {
            let yVal = cachedData.yardsUnits && cachedData.yardsUnits[u.key] !== undefined ? cachedData.yardsUnits[u.key] : (u.key === 'snob' ? 1 : 0);
            let oVal = cachedData.offsUnits && cachedData.offsUnits[u.key] !== undefined ? cachedData.offsUnits[u.key] : (u.key === 'axe' || u.key === 'light' ? 100 : 0);

            yGrid.append('<div>'+u.short+'<br><input type="number" id="yU_'+u.key+'" value="'+yVal+'" style="width:100%;text-align:center;padding:1px;border:1px solid #c7b299;border-radius:2px;background:#fff;"></div>');
            oGrid.append('<div>'+u.short+'<br><input type="number" id="oU_'+u.key+'" value="'+oVal+'" style="width:100%;text-align:center;padding:1px;border:1px solid #c7b299;border-radius:2px;background:#fff;"></div>');
        });
    }

    rebuildDynamicUI();

    $('#calcWithYardsToggle').change(function(){ calcWithYards = $(this).is(':checked'); saveStateToCache(); });
    $('#calcWithOffsToggle').change(function(){ calcWithOffs = $(this).is(':checked'); saveStateToCache(); });
    $('#worldArchersToggle').change(function(){ hasArchers = $(this).is(':checked'); rebuildDynamicUI(); saveStateToCache(); });
    $('#mobileModeToggle').change(function(){
        isMobileMode = $(this).is(':checked');
        $('#twSnipe').css(getPanelStyles(isMobileMode));
        $('#modeTitleLbl').text(isMobileMode ? 'МОБИЛЬНЫЙ' : 'PRO');
        saveStateToCache();
    });

    let isDragging = false, startX, startY, initialLeft, initialTop;
    $('#twSnipeHeader').on('mousedown touchstart', function(e) {
        if ($(e.target).is('span, input, label')) return;
        isDragging = true;
        let clientX = e.clientX || (e.originalEvent.touches && e.originalEvent.touches[0].clientX);
        let clientY = e.clientY || (e.originalEvent.touches && e.originalEvent.touches[0].clientY);
        startX = clientX; startY = clientY;
        let el = $('#twSnipe');
        initialLeft = el.offset().left; initialTop = el.offset().top;
        el.css({right: 'auto', bottom: 'auto', transform: 'none'});
        e.preventDefault();
    });

    $(document).on('mousemove touchmove', function(e) {
        let clientX = e.clientX || (e.originalEvent.touches && e.originalEvent.touches[0].clientX);
        let clientY = e.clientY || (e.originalEvent.touches && e.originalEvent.touches[0].clientY);
        if (!clientX || !clientY) return;
        if (isDragging) {
            let dx = clientX - startX, dy = clientY - startY;
            $('#twSnipe').css({ left: (initialLeft + dx) + 'px', top: (initialTop + dy) + 'px' });
        }
    });

    $(document).on('mouseup touchend', function() { isDragging = false; });

    if(cachedData.targetsCoord) $('#targetsCoord').val(cachedData.targetsCoord);
    if(cachedData.yardsSource) $('#yardsSource').val(cachedData.yardsSource);
    if(cachedData.offsSource) $('#offsSource').val(cachedData.offsSource);
    if(cachedData.yardAllocExport) $('#yardAllocExport').val(cachedData.yardAllocExport);
    if(cachedData.unplannedExport) { $('#unplannedExport').val(cachedData.unplannedExport); syncCounter('#unplannedExport', '#unplannedCount'); }
    if(cachedData.unplannedYardsExport) { $('#unplannedYardsExport').val(cachedData.unplannedYardsExport); syncCounter('#unplannedYardsExport', '#unplannedYardsCount'); }
    if(cachedData.reserveOffsExport) { $('#reserveOffsExport').val(cachedData.reserveOffsExport); syncCounter('#reserveOffsExport', '#reserveCount'); }
    if(cachedData.unfitCoordsExport) { $('#unfitCoordsExport').val(cachedData.unfitCoordsExport); syncCounter('#unfitCoordsExport', '#unfitCount'); }
    if(cachedData.yardsTime) $('#yardsTime').val(cachedData.yardsTime);
    if(cachedData.yardsDate) $('#yardsDate').val(cachedData.yardsDate);
    if(cachedData.offsTime) $('#offsTime').val(cachedData.offsTime);
    if(cachedData.offsDate) $('#offsDate').val(cachedData.offsDate);
    if(cachedData.yardsUnit) $('#yardsUnit').val(cachedData.yardsUnit);
    if(cachedData.yardsType) $('#yardsType').val(cachedData.yardsType);
    if(cachedData.offsUnit) $('#offsUnit').val(cachedData.offsUnit);
    if(cachedData.offsType) $('#offsType').val(cachedData.offsType);
    if(cachedData.worldSpeed) $('#worldSpeed').val(cachedData.worldSpeed);
    if(cachedData.attacksPerTarget !== undefined) $('#snipeAttacksPerTarget').val(cachedData.attacksPerTarget);
    if(cachedData.maxAttacksPerSource !== undefined) $('#maxAttacksPerSource').val(cachedData.maxAttacksPerSource);
    if(cachedData.yardsAttacksPerTarget !== undefined) $('#yardsAttacksPerTarget').val(cachedData.yardsAttacksPerTarget);
    if(cachedData.maxYardsAttacksPerSource !== undefined) $('#maxYardsAttacksPerSource').val(cachedData.maxYardsAttacksPerSource);
    if(cachedData.maxTravelTimeToggle !== undefined) $('#maxTravelTimeToggle').prop('checked', cachedData.maxTravelTimeToggle);
    if(cachedData.maxTravelHours) $('#maxTravelHours').val(cachedData.maxTravelHours);
    if(cachedData.maxOffsTravelTimeToggle !== undefined) $('#maxOffsTravelTimeToggle').prop('checked', cachedData.maxOffsTravelTimeToggle);
    if(cachedData.maxOffsTravelHours) $('#maxOffsTravelHours').val(cachedData.maxOffsTravelHours);
    if(cachedData.minBdYardsToggle !== undefined) $('#minBdYardsToggle').prop('checked', cachedData.minBdYardsToggle);
    if(cachedData.minBdYardsVal) $('#minBdYardsVal').val(cachedData.minBdYardsVal);
    if(cachedData.minBdOffsToggle !== undefined) $('#minBdOffsToggle').prop('checked', cachedData.minBdOffsToggle);
    if(cachedData.minBdOffsVal) $('#minBdOffsVal').val(cachedData.minBdOffsVal);
    if(cachedData.noNightSend !== undefined) $('#noNightSend').prop('checked', cachedData.noNightSend);
    if(cachedData.nightStart) $('#nightStart').val(cachedData.nightStart);
    if(cachedData.nightEnd) $('#nightEnd').val(cachedData.nightEnd);
    if(cachedData.skipAlreadySavedSources !== undefined) $('#skipAlreadySavedSources').prop('checked', cachedData.skipAlreadySavedSources);
    if(cachedData.coordMode !== undefined) $('#snipeCoordMode').prop('checked', cachedData.coordMode);
    if(cachedData.uniqueTargetsToggle !== undefined) $('#uniqueTargetsToggle').prop('checked', cachedData.uniqueTargetsToggle);
    if(cachedData.ratioFilterToggle !== undefined) $('#ratioFilterToggle').prop('checked', cachedData.ratioFilterToggle);
    if(cachedData.twRatioMode) { $('#twRatioMode').val(cachedData.twRatioMode).trigger('change'); }
    if(cachedData.twCustomRatioVal) $('#twCustomRatioVal').val(cachedData.twCustomRatioVal);
    if(cachedData.twCasualPctVal) $('#twCasualPctVal').val(cachedData.twCasualPctVal);

    function saveStateToCache() {
        let collectUnits = prefix => {
            let obj = {};
            let cfg = $('#worldArchersToggle').is(':checked') ? unitsConfigWithArchers : unitsConfigWithoutArchers;
            cfg.forEach(u => {
                let val = $('#'+prefix+'U_'+u.key).val();
                if(val !== undefined) obj[u.key] = val || 0;
            });
            return obj;
        };

        let state = {
            targetsCoord: $('#targetsCoord').val(), yardsSource: $('#yardsSource').val(),
            offsSource: $('#offsSource').val(), yardAllocExport: $('#yardAllocExport').val(),
            unplannedExport: $('#unplannedExport').val(),
            unplannedYardsExport: $('#unplannedYardsExport').val(),
            reserveOffsExport: $('#reserveOffsExport').val(),
            unfitCoordsExport: $('#unfitCoordsExport').val(),
            yardsTime: $('#yardsTime').val(), yardsDate: $('#yardsDate').val(),
            offsTime: $('#offsTime').val(), offsDate: $('#offsDate').val(),
            yardsUnit: $('#yardsUnit').val(), yardsType: $('#yardsType').val(),
            offsUnit: $('#offsUnit').val(), offsType: $('#offsType').val(),
            worldSpeed: $('#worldSpeed').val(), attacksPerTarget: $('#snipeAttacksPerTarget').val(),
            maxAttacksPerSource: $('#maxAttacksPerSource').val(),
            yardsAttacksPerTarget: $('#yardsAttacksPerTarget').val(),
            maxYardsAttacksPerSource: $('#maxYardsAttacksPerSource').val(),
            maxTravelTimeToggle: $('#maxTravelTimeToggle').is(':checked'), maxTravelHours: $('#maxTravelHours').val(),
            maxOffsTravelTimeToggle: $('#maxOffsTravelTimeToggle').is(':checked'), maxOffsTravelHours: $('#maxOffsTravelHours').val(),
            minBdYardsToggle: $('#minBdYardsToggle').is(':checked'), minBdYardsVal: $('#minBdYardsVal').val(),
            minBdOffsToggle: $('#minBdOffsToggle').is(':checked'), minBdOffsVal: $('#minBdOffsVal').val(),
            noNightSend: $('#noNightSend').is(':checked'), nightStart: $('#nightStart').val(), nightEnd: $('#nightEnd').val(),
            skipAlreadySavedSources: $('#skipAlreadySavedSources').is(':checked'), coordMode: $('#snipeCoordMode').is(':checked'),
            uniqueTargetsToggle: $('#uniqueTargetsToggle').is(':checked'),
            ratioFilterToggle: $('#ratioFilterToggle').is(':checked'), twRatioMode: $('#twRatioMode').val(),
            twCustomRatioVal: $('#twCustomRatioVal').val(), twCasualPctVal: $('#twCasualPctVal').val(),
            mobileMode: $('#mobileModeToggle').is(':checked'), hasArchers: $('#worldArchersToggle').is(':checked'),
            calcWithYards: $('#calcWithYardsToggle').is(':checked'), calcWithOffs: $('#calcWithOffsToggle').is(':checked'),
            timeOffsetHours: $('#timeOffsetInput').val(),
            yardsUnits: collectUnits('y'), offsUnits: collectUnits('o'),
            savedRoutes: window.twSavedRoutes, lastCalculatedRoutes: window.lastCalculatedRoutes
        };
        localStorage.setItem('twSnipeCache', JSON.stringify(state));
    }

    if(window.lastCalculatedRoutes && window.lastCalculatedRoutes.length > 0) {
        renderCalculatedUI(window.lastCalculatedRoutes);
    }

    $('#twSnipe').on('input change', 'input, textarea, select', function(){
        if (this.id === 'unplannedExport') syncCounter('#unplannedExport', '#unplannedCount');
        if (this.id === 'unplannedYardsExport') syncCounter('#unplannedYardsExport', '#unplannedYardsCount');
        if (this.id === 'reserveOffsExport') syncCounter('#reserveOffsExport', '#reserveCount');
        if (this.id === 'unfitCoordsExport') syncCounter('#unfitCoordsExport', '#unfitCount');
        saveStateToCache();
    });

    $('#clearCacheBtn').click(function(){
        localStorage.removeItem('twSnipeCache');
        $('#targetsCoord, #yardsSource, #offsSource, #unfitCoordsExport, #reserveOffsExport, #yardAllocExport, #unplannedExport, #unplannedYardsExport').val('');
        $('#snipeAttacksPerTarget').val('3'); $('#maxAttacksPerSource').val('1');
        $('#yardsAttacksPerTarget').val('1'); $('#maxYardsAttacksPerSource').val('1');
        $('#worldSpeed').val('1.0'); $('#timeOffsetInput').val('0');
        $('#unfitCount, #reserveCount, #unplannedCount, #unplannedYardsCount').text('0');
        window.twSavedRoutes = []; window.lastCalculatedRoutes = [];
        updateExportAndUI();
        $('#snipeSt').html('Кеш очищен.');
    });

    $('#clearCalculatedBtn').click(function(){
        window.lastCalculatedRoutes = [];
        saveStateToCache();
        $('#snipeSt').html('Выберите этап расчета.');
    });

    $('#copyUnplannedYardsBtn').click(function(){
        let textarea = document.getElementById('unplannedYardsExport');
        if(!textarea.value.trim()){ alert('Нет неиспользованных источников дворов'); return; }
        textarea.select(); try { document.execCommand('copy'); alert('Скопировано!'); } catch(err) {}
    });

    $('#copyYardAllocBtn').click(function(){
        let textarea = document.getElementById('yardAllocExport');
        if(!textarea.value.trim()){ alert('Нет данных распределения дворов'); return; }
        textarea.select(); try { document.execCommand('copy'); alert('Скопировано!'); } catch(err) {}
    });

    $('#copyUnplannedBtn').click(function(){
        let textarea = document.getElementById('unplannedExport');
        if(!textarea.value.trim()){ alert('Нет данных в окне Нет пары / Вне плана'); return; }
        textarea.select(); try { document.execCommand('copy'); alert('Скопировано!'); } catch(err) {}
    });

    let parseUnitVal=s=>{
        if(!s)return 0;
        let clean = s.trim().replace(/\./g,'').replace(/\s/g,'');
        let parts = clean.split('/');
        return parseInt((parts.length > 1 ? parts[1] : parts[0]).replace(/\D/g,''),10)||0;
    };

    let speeds={spear:18,sword:22,axe:18,archer:18,spy:9,light:10,marcher:10,heavy:11,ram:30,catapult:30,knight:10,snob:35};

    function updateExportAndUI(){
        let container=$('#savedListContainer'),countSpan=$('#savedCount');
        countSpan.text(window.twSavedRoutes.length);
        saveStateToCache();
        if(window.twSavedRoutes.length===0){
            container.html('Пока пусто.'); $('#snipeExport').val('');
            return;
        }
        window.twSavedRoutes.sort((a,b)=>a.sendTimestamp-b.sendTimestamp);
        let html='',bbTable='[table]\n[**]ID[||]Ник[||]Тип атаки[||]вид[||]откуда[||]куда[||]время отправки[||]время прихода[||]ссылка[/**]\n';
        window.twSavedRoutes.forEach((item,index)=>{
            let idx=index+1;
            let sourceOwnerName = item.sourceOwnerName || game_data.player.name;
            html+='<div style="border-bottom:1px solid #eee;padding:2px 0;display:flex;justify-content:space-between;align-items:center;">'+
                  '<span style="font-size:9px;"><b>'+idx+'. ['+sourceOwnerName+'] '+item.attackType+' ➔ Цель '+item.targetCoord+'</b> <span style="color:#b22222;">Отпр: '+item.sendTimeStr+'</span></span>'+
                  '<button class="delSavedBtn" data-id="'+item.uniqueId+'" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;cursor:pointer;font-size:8px;border-radius:2px;">&times;</button>'+
                  '</div>';
            bbTable+='[*]' + idx + '[|]' + sourceOwnerName + '[|]' + item.attackType + '[|][unit]' + item.unitKey + '[/unit][|][coord]' + item.coord + '[/coord][|][coord]' + item.targetCoord + '[/coord][|][b]' + item.sendTimeStr + '[/b][|]' + item.arrTimeStr + '[|][url=' + item.placeUrl + ']Rally point[/url][/*]\n';
        });
        bbTable+='[/table]';
        container.html(html);
        $('#snipeExport').val(bbTable);
    }

    $('#copyUnfitCoordsBtn').click(function(){
        let textarea = document.getElementById('unfitCoordsExport');
        if(!textarea.value.trim()){ alert('Нет отсеянных координат'); return; }
        textarea.select(); try { document.execCommand('copy'); alert('Скопировано!'); } catch(err) {}
    });

    $('#copyReserveBtn').click(function(){
        let textarea = document.getElementById('reserveOffsExport');
        if(!textarea.value.trim()){ alert('Нет неиспользованных оффов'); return; }
        textarea.select(); try { document.execCommand('copy'); alert('Скопировано!'); } catch(err) {}
    });

    $(document).on('click','.delSavedBtn',function(){
        let uid=$(this).attr('data-id');
        window.twSavedRoutes=window.twSavedRoutes.filter(item=>item.uniqueId!==uid);
        updateExportAndUI();
    });

    $('#clearAllSaved').click(function(){ window.twSavedRoutes=[]; updateExportAndUI(); });

    $('#saveAllRoutes').click(function(){
        if(!window.lastCalculatedRoutes || window.lastCalculatedRoutes.length === 0){ return; }
        window.lastCalculatedRoutes.forEach(routeObj => {
            let exists = window.twSavedRoutes.some(item => item.coord === routeObj.coord && item.sendTimestamp === routeObj.sendTimestamp && item.targetCoord === routeObj.targetCoord);
            if(!exists){ window.twSavedRoutes.push(routeObj); }
        });
        updateExportAndUI();
    });

    $('#copyExportBtn').click(function(){
        let textarea = document.getElementById('snipeExport');
        if(!textarea.value.trim()){ return; }
        textarea.select(); try { document.execCommand('copy'); alert('Скопировано!'); } catch(err) {}
    });

    function parseCoordsFromText(text) {
        let results = [];
        let cleanText = text.replace(/\[\/?coord\]/g, '').replace(/\[\/?b\]/g, '').replace(/\[\/?table\]/g, '');
        let regex = /(\d{3}\|\d{3})/g;
        let match;
        let isUnique = $('#uniqueTargetsToggle').is(':checked');
        while ((match = regex.exec(cleanText)) !== null) {
            let coord = match[1];
            let parts = coord.split('|');
            if (!isUnique || !results.some(r => r.coord === coord)) {
                results.push({ coord: coord, name: '', x: parseInt(parts[0], 10), y: parseInt(parts[1], 10) });
            }
        }
        return results;
    }

    function parseYardAllocFromText(text) {
        let rows = [];
        let lines = text.split('\n');
        lines.forEach(line => {
            let coordMatch = line.match(/(\d{3}\|\d{3})/g);
            if (coordMatch && coordMatch.length >= 1) {
                let targetCoord = coordMatch[coordMatch.length - 1];
                let nickMatch = line.match(/\[([^\]]+)\]/);
                let nick = nickMatch ? nickMatch[1] : game_data.player.name;
                let tParts = targetCoord.split('|');
                rows.push({
                    nick: nick.trim(),
                    targetCoord: targetCoord,
                    x: parseInt(tParts[0], 10),
                    y: parseInt(tParts[1], 10)
                });
            }
        });
        return rows;
    }

    function timeToSec(tStr) {
        let p = tStr.split(':');
        if (p.length < 2) return 0;
        return parseInt(p[0], 10)*3600 + parseInt(p[1], 10)*60 + (p[2] ? parseInt(p[2], 10) : 0);
    }

    function calculateMorale(attackerPoints, defenderPoints) {
        if (!attackerPoints || attackerPoints <= 0 || !defenderPoints || defenderPoints <= 0) return 100;
        let morale = (125 * (defenderPoints / attackerPoints)) + 30;
        if (morale > 100) morale = 100;
        if (morale < 50) morale = 50;
        return Math.round(morale);
    }

    function checkRatio(attackerPoints, defenderPoints, isBarbarian) {
        let mode = $('#twRatioMode').val();
        if (mode === 'off' || mode === 'fog') return { ok: true, warn: '' };
        if (!$('#ratioFilterToggle').is(':checked')) return { ok: true, warn: '' };

        let atk = Number(attackerPoints) || 0;
        let def = Number(defenderPoints) || 0;
        if (isBarbarian || atk <= 0 || def <= 0) return { ok: true, warn: '' };

        let minLimit = 0, maxLimit = Infinity;
        if (mode === '20_1') {
            minLimit = Math.ceil(atk / 20);
            maxLimit = atk * 20;
        } else if (mode === 'custom') {
            let f = parseFloat($('#twCustomRatioVal').val()) || 20;
            minLimit = Math.ceil(atk / f);
            maxLimit = atk * f;
        } else if (mode === 'casual') {
            let pct = (parseFloat($('#twCasualPctVal').val()) || 20) / 100;
            minLimit = Math.ceil(atk * (1 - pct));
            maxLimit = Math.floor(atk * (1 + pct));
        }

        if (def < minLimit || def > maxLimit) {
            return { ok: false, warn: '20:1?' };
        }
        return { ok: true, warn: '' };
    }

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function parseRatioProtectionFromHtml(html) {
        let doc = $(html);
        let contents = doc.find('.content');
        let texts = [];
        contents.each(function() {
            let normalized = $(this).text().replace(/\s+/g, ' ').trim();
            if (normalized) texts.push(normalized);
        });
        let joined = texts.join(' | ');
        if (!joined) {
            joined = (doc.find('#content_value, .error_box, .info_box, .error').text() || '').replace(/\s+/g, ' ').trim();
        }
        let ratioMatch = joined.match(/До\s+([^.]+?)\s+целевая деревня может нападать и подвергаться нападению только при соотношении очков нападающей и обороняющейся сторон не превышающем\s+([^.]+?)(?:\.|$)/i);
        if (ratioMatch) {
            return {
                blocked: true,
                until: ratioMatch[1].trim(),
                ratio: ratioMatch[2].trim(),
                reason: '20:1 (до ' + ratioMatch[1].trim() + ')'
            };
        }
        if (/соотношении очков[^.]*20\s*к\s*1|не превышающем\s+20\s*к\s*1|защита новичков/i.test(joined)) {
            let untilMatch = joined.match(/До\s+([0-9.\s:]+)/i);
            let untilStr = untilMatch ? untilMatch[1].trim() : '';
            return {
                blocked: true,
                until: untilStr,
                ratio: '20 к 1',
                reason: untilStr ? ('20:1 (до ' + untilStr + ')') : '20:1 / защита'
            };
        }
        return { blocked: false, reason: '' };
    }

    async function verifyTargetAttackable(sourceCoord, targetCoord, villagesMap) {
        let [tx, ty] = targetCoord.split('|');
        let srcVill = villagesMap && villagesMap[sourceCoord] ? villagesMap[sourceCoord] : null;
        let vParam = (srcVill && srcVill.id) ? ('village=' + srcVill.id + '&') : '';
        let url = 'game.php?' + sitterParam + vParam + 'screen=place&x=' + tx + '&y=' + ty;
        try {
            let html = await $.get(url);
            let parsed = parseRatioProtectionFromHtml(html);
            return { ok: !parsed.blocked, reason: parsed.reason };
        } catch(e) {
            return { ok: true, reason: '' };
        }
    }

    $('#verifyPlaceBtn').click(async function(){
        if (!window.lastCalculatedRoutes || window.lastCalculatedRoutes.length === 0) {
            alert('Сначала выполните расчёт (Этап 1 или Этап 2).');
            return;
        }
        let btn = $(this);
        btn.prop('disabled', true);
        let statusEl = $('#placeVerifyStatus');
        let villagesMap = window.twWorldVillages || {};

        let byTarget = new Map();
        window.lastCalculatedRoutes.forEach(r => {
            if (!byTarget.has(r.targetCoord)) byTarget.set(r.targetCoord, r);
        });

        let targetsList = Array.from(byTarget.entries());
        let blockedTargets = new Map();
        let checked = 0;

        for (let [tCoord, route] of targetsList) {
            checked++;
            statusEl.text('Проверка ' + checked + '/' + targetsList.length + '...');
            let res = await verifyTargetAttackable(route.coord, tCoord, villagesMap);
            if (!res.ok) blockedTargets.set(tCoord, tCoord + ' — ' + res.reason);
            await sleep(320);
        }

        if (blockedTargets.size > 0) {
            window.lastCalculatedRoutes = window.lastCalculatedRoutes.filter(r => !blockedTargets.has(r.targetCoord));
            let curUnplanned = ($('#unplannedExport').val() || '').split('\n').map(s => s.trim()).filter(Boolean);
            let setUnplanned = new Set(curUnplanned);
            blockedTargets.forEach(line => setUnplanned.add(line));
            let arrUnplanned = Array.from(setUnplanned);
            $('#unplannedExport').val(arrUnplanned.join('\n'));
            $('#unplannedCount').text(arrUnplanned.length);
            renderCalculatedUI(window.lastCalculatedRoutes);
        }
        statusEl.text('Готово. Заблокировано: ' + blockedTargets.size);
        btn.prop('disabled', false);
    });

    function fetchWorldDataAndRun(callback) {
        if (window.twWorldPlayers && window.twWorldVillages && window.twWorldPlayerPoints) {
            callback(window.twWorldPlayers, window.twWorldVillages, window.twWorldPlayerPoints);
            return;
        }
        let mapBaseUrl = window.location.origin + '/map/';
        $.when(
            $.get(mapBaseUrl + 'player.txt').catch(() => ({responseText: ''})),
            $.get(mapBaseUrl + 'village.txt').catch(() => ({responseText: ''}))
        ).done(function(playerRes, villageRes) {
            let playersMap = {};
            let playerPointsMap = {};
            let pText = Array.isArray(playerRes) ? playerRes[0] : (playerRes.responseText || '');
            let vText = Array.isArray(villageRes) ? villageRes[0] : (villageRes.responseText || '');

            pText.split('\n').forEach(line => {
                if(!line.trim()) return;
                let parts = line.split(',');
                if(parts.length >= 2) {
                    let pId = String(parts[0]).trim();
                    let pName = parts[1];
                    let pPts = parts.length >= 5 ? (parseInt(parts[4], 10) || 0) : 0;
                    try { pName = decodeURIComponent(pName.replace(/\+/g, ' ')); }
                    catch(e) { pName = pName.replace(/\+/g, ' '); }
                    playersMap[pId] = pName;
                    playerPointsMap[pId] = pPts;
                }
            });

            let villagesMap = {};
            vText.split('\n').forEach(line => {
                if(!line.trim()) return;
                let parts = line.split(',');
                if(parts.length >= 6) {
                    let vX = parseInt(parts[2], 10), vY = parseInt(parts[3], 10);
                    let ownerId = String(parts[4]).trim();
                    let vName = parts[1];
                    let vPoints = parseInt(parts[5], 10) || 0;
                    try { vName = decodeURIComponent(vName.replace(/\+/g, ' ')); } catch(e){}
                    villagesMap[vX + '|' + vY] = {
                        id: String(parts[0]).trim(),
                        ownerId: ownerId,
                        ownerName: ownerId === '0' ? 'Варварка' : (playersMap[ownerId] || game_data.player.name),
                        villageName: vName,
                        points: vPoints
                    };
                }
            });
            window.twWorldPlayers = playersMap;
            window.twWorldVillages = villagesMap;
            window.twWorldPlayerPoints = playerPointsMap;
            callback(playersMap, villagesMap, playerPointsMap);
        });
    }

    function getOffsetCorrectedTimestamp(dateStr, timeStr) {
        let [d, m, y] = dateStr.split('.').map(Number);
        let [th, tm, ts] = timeStr.split(':').map(Number);
        let targetYear = (y < 100 ? y + 2000 : y);
        let offsetHours = parseFloat($('#timeOffsetInput').val()) || 0;
        return Date.UTC(targetYear, m - 1, d, th - offsetHours, tm || 0, ts || 0);
    }

    function fetchOwnUnits(callback) {
        let sfx = 'game.php?' + sitterParam;
        $.get(sfx+'screen=overview_villages&mode=units&page=-1&', function(page){
            let rows=$(page).find('tr').filter(function(){return $(this).find('.quickedit-vn').length>0;});
            let allFetchedSources=[];
            let archersActive = $('#worldArchersToggle').is(':checked');
            let villagesMap = window.twWorldVillages || {};

            rows.each(function(){
                let vn=$(this).find('.quickedit-vn');
                if(!vn.length)return;
                let name=vn.text().replace(/\(\d{3}\|\d{3}\)/g, '').replace(/K\d+/g, '').trim().split('\n')[0].trim()||"Деревня";
                let vId=(vn.find('a').attr('href').match(/village=(\d+)/)||[])[1],
                    vCoordsMatch=$(this).text().match(/\d{3}\|\d{3}/);
                if(!vCoordsMatch||!vId)return;
                let curCoordStr=vCoordsMatch[0];
                let cParts=curCoordStr.split('|'), vX=parseInt(cParts[0],10), vY=parseInt(cParts[1],10), tds=$(this).find('td');
                let sOwner = (villagesMap[curCoordStr] ? villagesMap[curCoordStr].ownerName : game_data.player.name);

                let uData = {
                    spear: parseUnitVal(tds.filter('.unit-item-spear').text() || tds.eq(2).text()),
                    sword: parseUnitVal(tds.filter('.unit-item-sword').text() || tds.eq(3).text()),
                    axe: parseUnitVal(tds.filter('.unit-item-axe').text() || tds.eq(4).text())
                };

                if(archersActive) {
                    uData.archer = parseUnitVal(tds.filter('.unit-item-archer').text() || tds.eq(5).text());
                    uData.spy = parseUnitVal(tds.filter('.unit-item-spy').text() || tds.eq(6).text());
                    uData.light = parseUnitVal(tds.filter('.unit-item-light').text() || tds.eq(7).text());
                    uData.marcher = parseUnitVal(tds.filter('.unit-item-marcher').text() || tds.eq(8).text());
                    uData.heavy = parseUnitVal(tds.filter('.unit-item-heavy').text() || tds.eq(9).text());
                    uData.ram = parseUnitVal(tds.filter('.unit-item-ram').text() || tds.eq(10).text());
                    uData.catapult = parseUnitVal(tds.filter('.unit-item-catapult').text() || tds.eq(11).text());
                    uData.knight = parseUnitVal(tds.filter('.unit-item-knight').text() || tds.eq(12).text());
                    uData.snob = parseUnitVal(tds.filter('.unit-item-snob').text() || tds.eq(13).text());
                } else {
                    uData.spy = parseUnitVal(tds.filter('.unit-item-spy').text() || tds.eq(5).text());
                    uData.light = parseUnitVal(tds.filter('.unit-item-light').text() || tds.eq(6).text());
                    uData.heavy = parseUnitVal(tds.filter('.unit-item-heavy').text() || tds.eq(7).text());
                    uData.ram = parseUnitVal(tds.filter('.unit-item-ram').text() || tds.eq(8).text());
                    uData.catapult = parseUnitVal(tds.filter('.unit-item-catapult').text() || tds.eq(9).text());
                    uData.knight = parseUnitVal(tds.filter('.unit-item-knight').text() || tds.eq(10).text());
                    uData.snob = parseUnitVal(tds.filter('.unit-item-snob').text() || tds.eq(11).text());
                }

                allFetchedSources.push({id:vId, name:name, ownerName:sOwner, x:vX, y:vY, coord:curCoordStr, units:uData});
            });

            callback(allFetchedSources);
        });
    }

    // ЭТАП 1: РАСПРЕДЕЛЕНИЕ ДВОРОВ
    $('#calcYardsBtn').click(function(){
        let st=$('#snipeSt'),
            targetsCoordText=$('#targetsCoord').val(),
            yardsSourceText=$('#yardsSource').val(),
            worldSpeed = parseFloat($('#worldSpeed').val()) || 1.0,
            yardsAttacksPerTarget = parseInt($('#yardsAttacksPerTarget').val(), 10) || 1,
            maxYardsAttacksPerSource = parseInt($('#maxYardsAttacksPerSource').val(), 10) || 1,
            yTimeStr=$('#yardsTime').val().trim(), yDateStr=$('#yardsDate').val().trim(),
            yardsUnitKey=$('#yardsUnit').val(), yardsAttackType=$('#yardsType').val(),
            maxTravelTimeEnabled = $('#maxTravelTimeToggle').is(':checked'),
            maxTravelHours = parseFloat($('#maxTravelHours').val()) || 34,
            minBdYardsEnabled = $('#minBdYardsToggle').is(':checked'),
            minBdYardsVal = parseFloat($('#minBdYardsVal').val()) || 50,
            isCoordMode = $('#snipeCoordMode').is(':checked'),
            skipSavedSources = $('#skipAlreadySavedSources').is(':checked'),
            uniqueTargetsEnabled = $('#uniqueTargetsToggle').is(':checked'),
            isFogMode = $('#twRatioMode').val() === 'fog';

        let targets = parseCoordsFromText(targetsCoordText);
        if(targets.length === 0){
            st.html('<span style="color:red;">Введите цели для расчета дворов!</span>');
            return;
        }

        if (uniqueTargetsEnabled && window.twSavedRoutes && window.twSavedRoutes.length > 0) {
            let savedTargetSet = new Set(window.twSavedRoutes.map(r => r.targetCoord));
            targets = targets.filter(t => !savedTargetSet.has(t.coord));
        }

        let yardsTargetDate = getOffsetCorrectedTimestamp(yDateStr, yTimeStr);
        if(isNaN(yardsTargetDate)){ yardsTargetDate = Date.now() + 3600000; }
        let ySpeedMin = (speeds[yardsUnitKey] || 35) / worldSpeed;
        st.html('Загрузка карты и распределение дворов...');

        fetchWorldDataAndRun(function(playersMap, villagesMap, playerPointsMap) {
            let myPlayerId = String(game_data.player.id);
            let myPlayerPoints = playerPointsMap[myPlayerId] || 10000;

            targets.forEach(t => {
                let vInf = villagesMap[t.coord];
                t.name = vInf ? vInf.villageName : '';
                t.ownerName = vInf ? vInf.ownerName : game_data.player.name;
                t.ownerId = vInf ? vInf.ownerId : myPlayerId;
                t.isBarbarian = vInf ? (vInf.ownerId === '0') : false;
                t.defenderPoints = (vInf && vInf.ownerId !== '0') ? (playerPointsMap[vInf.ownerId] || 0) : 0;
            });

            let allowedYardsCoords = parseCoordsFromText(yardsSourceText);

            function processYardsList(allFetchedSources) {
                let yTemplate = {};
                let cfg = $('#worldArchersToggle').is(':checked') ? unitsConfigWithArchers : unitsConfigWithoutArchers;
                cfg.forEach(u => { yTemplate[u.key] = parseInt($('#yU_'+u.key).val(), 10) || 0; });

                let baseYardsList = isCoordMode ? allowedYardsCoords : allFetchedSources;
                let alreadySavedSourceCoords = new Set();
                if (skipSavedSources && window.twSavedRoutes) {
                    window.twSavedRoutes.forEach(r => alreadySavedSourceCoords.add(r.coord));
                }

                let validYardsSources = baseYardsList.map(item => {
                    let vData = villagesMap[item.coord];
                    let foundSrc = allFetchedSources.find(s => s.coord === item.coord);
                    let ownerId = vData ? vData.ownerId : myPlayerId;
                    return {
                        id: vData ? vData.id : '',
                        name: vData ? vData.villageName : (item.name || 'Деревня'),
                        ownerName: vData ? vData.ownerName : game_data.player.name,
                        ownerPoints: playerPointsMap[ownerId] || myPlayerPoints,
                        x: item.x, y: item.y, coord: item.coord,
                        units: foundSrc ? foundSrc.units : {}
                    };
                }).filter(v => {
                    if (skipSavedSources && alreadySavedSourceCoords.has(v.coord)) return false;
                    if (!isCoordMode) {
                        if ((v.units[yardsUnitKey] || 0) < (yTemplate[yardsUnitKey] || 1)) return false;
                        for (let u in yTemplate) { if ((v.units[u] || 0) < yTemplate[u]) return false; }
                    }
                    return true;
                });

                let maxTravelMin = maxTravelHours * 60;
                let yardPool = validYardsSources.map(y => ({
                    source: y,
                    nick: (y.ownerName || game_data.player.name).trim().toLowerCase().replace(/\s+/g, ' '),
                    used: 0,
                    maxAllowed: maxYardsAttacksPerSource
                }));

                let finalRoutes = [];
                let yardAllocSummary = [];
                let plannedTargets = new Set();
                let unmatchedTargets = [];
                let nowTime = Date.now();
                let useNoNight = $('#noNightSend').is(':checked');
                let nStartSec = timeToSec($('#nightStart').val());
                let nEndSec = timeToSec($('#nightEnd').val());

                let isNightTime = (sendDate) => {
                    if (!useNoNight) return false;
                    let sendSec = sendDate.getUTCHours() * 3600 + sendDate.getUTCMinutes() * 60 + sendDate.getUTCSeconds();
                    return (nStartSec < nEndSec) ? (sendSec >= nStartSec && sendSec <= nEndSec) : (sendSec >= nStartSec || sendSec <= nEndSec);
                };

                targets.forEach(target => {
                    if (minBdYardsEnabled) {
                        let currentBd = calculateMorale(myPlayerPoints, target.defenderPoints || 5000);
                        if (currentBd < minBdYardsVal) {
                            unmatchedTargets.push(target.coord + ' — низкий БД (' + currentBd + '%)');
                            return;
                        }
                    }

                    let tOwner = (target.ownerName || game_data.player.name).trim().toLowerCase().replace(/\s+/g, ' ');
                    let candidates = [];

                    yardPool.forEach((y, idx) => {
                        if (y.used >= y.maxAllowed) return;
                        let chk = checkRatio(y.source.ownerPoints, target.defenderPoints, target.isBarbarian);
                        if (!chk.ok && !isFogMode) return;
                        let dist = Math.hypot(y.source.x - target.x, y.source.y - target.y);
                        let travelMin = dist * ySpeedMin;
                        if (maxTravelTimeEnabled && travelMin > maxTravelMin) return;
                        candidates.push({ idx: idx, dist: dist, sameNick: y.nick === tOwner, ratioOk: chk.ok });
                    });

                    candidates.sort((a, b) => {
                        if (a.sameNick !== b.sameNick) return a.sameNick ? -1 : 1;
                        return a.dist - b.dist;
                    });

                    let assigned = 0;
                    for (let c of candidates) {
                        if (assigned >= yardsAttacksPerTarget) break;
                        let poolItem = yardPool[c.idx];
                        if (poolItem.used >= poolItem.maxAllowed) continue;

                        poolItem.used++;
                        assigned++;
                        plannedTargets.add(target.coord);
                        yardAllocSummary.push(`[${poolItem.source.ownerName}] Двор ➔ Цель ${target.coord}`);

                        let sendDate = new Date(yardsTargetDate - (c.dist * ySpeedMin * 60 * 1000));
                        if (!isNightTime(sendDate) && sendDate.getTime() >= nowTime) {
                            finalRoutes.push({
                                source: poolItem.source, targetCoord: target.coord, targetName: target.name,
                                sendDate: sendDate, arrTime: yardsTargetDate, type: yardsAttackType, unit: yardsUnitKey
                            });
                        }
                    }

                    if (!plannedTargets.has(target.coord)) {
                        unmatchedTargets.push(target.coord + ' — нет подходящего источника');
                    }
                });

                $('#unplannedExport').val(unmatchedTargets.join('\n'));
                $('#unplannedCount').text(unmatchedTargets.length);
                $('#yardAllocExport').val(yardAllocSummary.join('\n'));

                let unusedYards = yardPool.filter(y => y.used === 0).map(y => y.source.coord + ' — не использован');
                $('#unplannedYardsExport').val(unusedYards.join('\n'));
                $('#unplannedYardsCount').text(unusedYards.length);

                finalRoutes.sort((a,b)=>a.sendDate-b.sendDate);
                window.lastCalculatedRoutes = [];
                let offsetHours = parseFloat($('#timeOffsetInput').val()) || 0;

                finalRoutes.forEach(item=>{
                    let v=item.source, tCoord=item.targetCoord;
                    let sd=item.sendDate, ad=new Date(item.arrTime);
                    let adjSend = new Date(sd.getTime() + (offsetHours * 3600000));
                    let adjArr = new Date(ad.getTime() + (offsetHours * 3600000));

                    let sendTimeStr=('0'+adjSend.getUTCDate()).slice(-2)+'.'+('0'+(adjSend.getUTCMonth()+1)).slice(-2)+'.'+adjSend.getUTCFullYear()+' '+('0'+adjSend.getUTCHours()).slice(-2)+':'+('0'+adjSend.getUTCMinutes()).slice(-2)+':'+('0'+adjSend.getUTCSeconds()).slice(-2);
                    let arrTimeStr=('0'+adjArr.getUTCDate()).slice(-2)+'.'+('0'+(adjArr.getUTCMonth()+1)).slice(-2)+'.'+adjArr.getUTCFullYear()+' '+('0'+adjArr.getUTCHours()).slice(-2)+':'+('0'+adjArr.getUTCMinutes()).slice(-2)+':'+('0'+adjArr.getUTCSeconds()).slice(-2);

                    let villageId = v.id || (villagesMap[v.coord] ? villagesMap[v.coord].id : '');
                    let tParts = tCoord.split('|');
                    let placeUrl = window.location.origin + window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1) + 'game.php?' + sitterParam + (villageId ? 'village=' + villageId + '&' : '') + 'screen=place&x=' + tParts[0] + '&y=' + tParts[1];

                    window.lastCalculatedRoutes.push({
                        uniqueId:'r_'+v.coord.replace('|','_')+'_'+tCoord.replace('|','_')+'_'+item.arrTime+'_'+Math.floor(Math.random()*10000),
                        name:v.name, coord:v.coord, targetCoord:tCoord, targetName:item.targetName||'', sourceOwnerName:v.ownerName || game_data.player.name,
                        attackType:item.type, unitKey:item.unit, sendTimestamp:sd.getTime(), sendTimeStr:sendTimeStr, arrTimeStr:arrTimeStr, placeUrl:placeUrl
                    });
                });

                renderCalculatedUI(window.lastCalculatedRoutes);
            }

            if(isCoordMode && allowedYardsCoords.length > 0) processYardsList([]);
            else fetchOwnUnits(processYardsList);
        });
    });

    // ЭТАП 2: РАСПРЕДЕЛЕНИЕ ОФФОВ
    $('#calcOffsBtn').click(function(){
        let st=$('#snipeSt'),
            withYards = $('#calcWithYardsToggle').is(':checked'),
            offsSourceText=$('#offsSource').val(),
            worldSpeed = parseFloat($('#worldSpeed').val()) || 1.0,
            attacksPerTarget = parseInt($('#snipeAttacksPerTarget').val(), 10) || 3,
            maxAttacksPerSource = parseInt($('#maxAttacksPerSource').val(), 10) || 1,
            oTimeStr=$('#offsTime').val().trim(), oDateStr=$('#offsDate').val().trim(),
            offsUnitKey=$('#offsUnit').val(), offsType=$('#offsType').val(),
            maxOffsTravelTimeEnabled = $('#maxOffsTravelTimeToggle').is(':checked'),
            maxOffsTravelHours = parseFloat($('#maxOffsTravelHours').val()) || 34,
            minBdOffsEnabled = $('#minBdOffsToggle').is(':checked'),
            minBdOffsVal = parseFloat($('#minBdOffsVal').val()) || 50,
            isCoordMode = $('#snipeCoordMode').is(':checked'),
            skipSavedSources = $('#skipAlreadySavedSources').is(':checked'),
            uniqueTargetsEnabled = $('#uniqueTargetsToggle').is(':checked'),
            isFogMode = $('#twRatioMode').val() === 'fog';

        let targetRows = withYards
            ? parseYardAllocFromText($('#yardAllocExport').val())
            : parseCoordsFromText($('#targetsCoord').val()).map(t => ({ nick: game_data.player.name, targetCoord: t.coord, x: t.x, y: t.y }));

        if(targetRows.length === 0){
            st.html('<span style="color:red;">Нет целей для распределения оффов.</span>');
            return;
        }

        if (uniqueTargetsEnabled && window.twSavedRoutes) {
            let savedTargetSet = new Set(window.twSavedRoutes.map(r => r.targetCoord));
            targetRows = targetRows.filter(r => !savedTargetSet.has(r.targetCoord));
        }

        let offsTargetDate = getOffsetCorrectedTimestamp(oDateStr, oTimeStr);
        if(isNaN(offsTargetDate)){ offsTargetDate = Date.now() + 3600000; }
        let oSpeedMin = (speeds[offsUnitKey] || 30) / worldSpeed;
        st.html('Загрузка карты и распределение оффов...');

        fetchWorldDataAndRun(function(playersMap, villagesMap, playerPointsMap) {
            let myPlayerId = String(game_data.player.id);
            let myPlayerPoints = playerPointsMap[myPlayerId] || 10000;
            let unmatchedTargets = [];

            targetRows.forEach(row => {
                let vInf = villagesMap[row.targetCoord];
                row.isBarbarian = vInf ? (vInf.ownerId === '0') : false;
                row.defenderPoints = (vInf && vInf.ownerId !== '0') ? (playerPointsMap[vInf.ownerId] || 0) : 0;
            });

            if (minBdOffsEnabled) {
                targetRows = targetRows.filter(row => {
                    let bd = calculateMorale(myPlayerPoints, row.defenderPoints || 5000);
                    if (bd < minBdOffsVal) { unmatchedTargets.push(row.targetCoord + ' — низкий БД (' + bd + '%)'); return false; }
                    return true;
                });
            }

            let allowedOffsCoords = parseCoordsFromText(offsSourceText);

            function processOffsList(allFetchedSources) {
                let oTemplate = {};
                let cfg = $('#worldArchersToggle').is(':checked') ? unitsConfigWithArchers : unitsConfigWithoutArchers;
                cfg.forEach(u => { oTemplate[u.key] = parseInt($('#oU_'+u.key).val(), 10) || 0; });

                let baseOffsList = isCoordMode ? allowedOffsCoords : allFetchedSources;
                let alreadySavedSourceCoords = new Set();
                if (skipSavedSources && window.twSavedRoutes) {
                    window.twSavedRoutes.forEach(r => alreadySavedSourceCoords.add(r.coord));
                }

                let validOffsSources = baseOffsList.map(item => {
                    let vData = villagesMap[item.coord];
                    let foundSrc = allFetchedSources.find(s => s.coord === item.coord);
                    let ownerId = vData ? vData.ownerId : myPlayerId;
                    return {
                        id: vData ? vData.id : '',
                        name: vData ? vData.villageName : 'Деревня',
                        ownerName: vData ? vData.ownerName : game_data.player.name,
                        ownerPoints: playerPointsMap[ownerId] || myPlayerPoints,
                        x: item.x, y: item.y, coord: item.coord,
                        units: foundSrc ? foundSrc.units : {}
                    };
                }).filter(v => {
                    if (skipSavedSources && alreadySavedSourceCoords.has(v.coord)) return false;
                    if (!isCoordMode) {
                        if ((v.units[offsUnitKey] || 0) < (oTemplate[offsUnitKey] || 1)) return false;
                        for (let u in oTemplate) { if ((v.units[u] || 0) < oTemplate[u]) return false; }
                    }
                    return true;
                });

                let maxOffsTravelMin = maxOffsTravelHours * 60;
                let offPool = validOffsSources.map(o => ({
                    source: o,
                    nick: (o.ownerName || game_data.player.name).trim().toLowerCase().replace(/\s+/g, ' '),
                    used: 0,
                    maxAllowed: maxAttacksPerSource
                }));

                let finalRoutes = [];
                let plannedTargets = new Set();
                let nowTime = Date.now();
                let useNoNight = $('#noNightSend').is(':checked');
                let nStartSec = timeToSec($('#nightStart').val());
                let nEndSec = timeToSec($('#nightEnd').val());

                let isNightTime = (sendDate) => {
                    if (!useNoNight) return false;
                    let sendSec = sendDate.getUTCHours() * 3600 + sendDate.getUTCMinutes() * 60 + sendDate.getUTCSeconds();
                    return (nStartSec < nEndSec) ? (sendSec >= nStartSec && sendSec <= nEndSec) : (sendSec >= nStartSec || sendSec <= nEndSec);
                };

                targetRows.forEach(row => {
                    let rowNick = (row.nick || game_data.player.name).trim().toLowerCase().replace(/\s+/g, ' ');
                    let candidates = [];

                    offPool.forEach((o, idx) => {
                        if (o.used >= o.maxAllowed) return;
                        let chk = checkRatio(o.source.ownerPoints, row.defenderPoints, row.isBarbarian);
                        if (!chk.ok && !isFogMode) return;
                        let dist = Math.hypot(o.source.x - row.x, o.source.y - row.y);
                        let travelMin = dist * oSpeedMin;
                        if (maxOffsTravelTimeEnabled && travelMin > maxOffsTravelMin) return;
                        candidates.push({ idx: idx, dist: dist, sameNick: o.nick === rowNick, ratioOk: chk.ok });
                    });

                    candidates.sort((a, b) => {
                        if (a.sameNick !== b.sameNick) return a.sameNick ? -1 : 1;
                        return a.dist - b.dist;
                    });

                    let assigned = 0;
                    for (let c of candidates) {
                        if (assigned >= attacksPerTarget) break;
                        let poolItem = offPool[c.idx];
                        if (poolItem.used >= poolItem.maxAllowed) continue;

                        poolItem.used++;
                        assigned++;
                        plannedTargets.add(row.targetCoord);

                        let sendDate = new Date(offsTargetDate - (c.dist * oSpeedMin * 60 * 1000));
                        if (!isNightTime(sendDate) && sendDate.getTime() >= nowTime) {
                            finalRoutes.push({
                                source: poolItem.source, targetCoord: row.targetCoord, targetName: '',
                                sendDate: sendDate, arrTime: offsTargetDate, type: offsType, unit: offsUnitKey
                            });
                        }
                    }

                    if (!plannedTargets.has(row.targetCoord)) {
                        unmatchedTargets.push(row.targetCoord + ' — нет подходящего оффа');
                    }
                });

                $('#unplannedExport').val(unmatchedTargets.join('\n'));
                $('#unplannedCount').text(unmatchedTargets.length);

                let reserves = offPool.filter(o => o.used < o.maxAllowed).map(o => o.source.coord);
                $('#reserveOffsExport').val(reserves.join('\n'));
                $('#reserveCount').text(reserves.length);

                finalRoutes.sort((a,b)=>a.sendDate-b.sendDate);
                window.lastCalculatedRoutes = [];
                let offsetHours = parseFloat($('#timeOffsetInput').val()) || 0;

                finalRoutes.forEach(item=>{
                    let v=item.source;
                    let sd=item.sendDate, ad=new Date(item.arrTime);
                    let adjSend = new Date(sd.getTime() + (offsetHours * 3600000));
                    let adjArr = new Date(ad.getTime() + (offsetHours * 3600000));

                    let sendTimeStr=('0'+adjSend.getUTCDate()).slice(-2)+'.'+('0'+(adjSend.getUTCMonth()+1)).slice(-2)+'.'+adjSend.getUTCFullYear()+' '+('0'+adjSend.getUTCHours()).slice(-2)+':'+('0'+adjSend.getUTCMinutes()).slice(-2)+':'+('0'+adjSend.getUTCSeconds()).slice(-2);
                    let arrTimeStr=('0'+adjArr.getUTCDate()).slice(-2)+'.'+('0'+(adjArr.getUTCMonth()+1)).slice(-2)+'.'+adjArr.getUTCFullYear()+' '+('0'+adjArr.getUTCHours()).slice(-2)+':'+('0'+adjArr.getUTCMinutes()).slice(-2)+':'+('0'+adjArr.getUTCSeconds()).slice(-2);

                    let villageId = v.id || (villagesMap[v.coord] ? villagesMap[v.coord].id : '');
                    let tParts = item.targetCoord.split('|');
                    let placeUrl = window.location.origin + window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1) + 'game.php?' + sitterParam + (villageId ? 'village=' + villageId + '&' : '') + 'screen=place&x=' + tParts[0] + '&y=' + tParts[1];

                    window.lastCalculatedRoutes.push({
                        uniqueId:'r_'+v.coord.replace('|','_')+'_'+item.targetCoord.replace('|','_')+'_'+item.arrTime+'_'+Math.floor(Math.random()*10000),
                        name:v.name, coord:v.coord, targetCoord:item.targetCoord, targetName:item.targetName||'', sourceOwnerName:v.ownerName || game_data.player.name,
                        attackType:item.type, unitKey:item.unit, sendTimestamp:sd.getTime(), sendTimeStr:sendTimeStr, arrTimeStr:arrTimeStr, placeUrl:placeUrl
                    });
                });

                renderCalculatedUI(window.lastCalculatedRoutes);
            }

            if(isCoordMode && allowedOffsCoords.length > 0) processOffsList([]);
            else fetchOwnUnits(processOffsList);
        });
    });

    function renderCalculatedUI(routesArray) {
        let st=$('#snipeSt');
        let html='', addedCount=0;
        routesArray.forEach(routeObj=>{
            addedCount++;
            if(addedCount<=150){
                let safeRouteData=JSON.stringify(routeObj).replace(/"/g,'&quot;');
                html+='<div style="border-bottom:1px solid #e3d2bd;padding:3px 0;display:flex;justify-content:space-between;align-items:center;">'+
                      '<span style="font-size:9px;"><b>['+routeObj.sourceOwnerName+'] '+routeObj.attackType+' ➔ Цель '+routeObj.targetCoord+'</b><br><span style="color:#b22222;">Отпр: '+routeObj.sendTimeStr+' | Прих: '+routeObj.arrTimeStr+'</span></span>'+
                      '<div style="display:flex;gap:3px;flex-shrink:0;">'+
                      '<button class="saveOneRoute" data-route="'+safeRouteData+'" style="background:#2e7d32;color:#fff;border:none;padding:2px 4px;cursor:pointer;font-size:8px;font-weight:bold;border-radius:2px;">Сохр.</button>'+
                      '<a href="'+routeObj.placeUrl+'" target="_blank" style="background:#8a4500;color:#fff;text-decoration:none;padding:2px 4px;border-radius:2px;font-size:8px;font-weight:bold;display:inline-block;">Перейти</a>'+
                      '</div>'+
                      '</div>';
            }
        });
        st.html('<b>Найдено маршрутов: '+addedCount+'</b>:<br>'+html);
        saveStateToCache();
    }

    $(document).on('click','.saveOneRoute',function(){
        let rawData=$(this).attr('data-route').replace(/&quot;/g,'"'),routeObj=JSON.parse(rawData);
        let exists=window.twSavedRoutes.some(item=>item.coord===routeObj.coord&&item.sendTimestamp===routeObj.sendTimestamp&&item.targetCoord===routeObj.targetCoord);
        if(!exists){ window.twSavedRoutes.push(routeObj); updateExportAndUI(); $(this).css({'background':'#555'}).text('✓').prop('disabled',true); }
    });

    updateExportAndUI();
})();
