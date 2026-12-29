// ==UserScript==
// @name         Tribal Wars Multi-Planner (v9.56 - Help Modal & Scrollbars)
// @namespace    https://github.com/
// @version      9.56
// @match        https://*.voynaplemyon.com/game.php*
// @description  Multi-planner with header Описание button opening a separate help modal, scrollbars & multi-side resize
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
    if(p.length){
        p.toggle();
        if(!p.is(':visible')) $('#twSnipeHelpModal').hide();
        return;
    }

    if(!document.getElementById('twSnipeScrollStyles')){
        $('<style id="twSnipeScrollStyles">').text(
            '#twSnipeBody,#twHelpBody{scrollbar-width:thin;scrollbar-color:#8a4500 #f3eadb;}'+
            '#twSnipeBody::-webkit-scrollbar,#twHelpBody::-webkit-scrollbar,#twSnipe textarea::-webkit-scrollbar,#twSnipe #coordCheckPreview::-webkit-scrollbar,#twSnipe #snipeSt::-webkit-scrollbar,#twSnipe #savedListContainer::-webkit-scrollbar{width:10px;height:10px;}'+
            '#twSnipeBody::-webkit-scrollbar-track,#twHelpBody::-webkit-scrollbar-track,#twSnipe textarea::-webkit-scrollbar-track,#twSnipe #coordCheckPreview::-webkit-scrollbar-track,#twSnipe #snipeSt::-webkit-scrollbar-track,#twSnipe #savedListContainer::-webkit-scrollbar-track{background:#f3eadb;border-radius:4px;}'+
            '#twSnipeBody::-webkit-scrollbar-thumb,#twHelpBody::-webkit-scrollbar-thumb,#twSnipe textarea::-webkit-scrollbar-thumb,#twSnipe #coordCheckPreview::-webkit-scrollbar-thumb,#twSnipe #snipeSt::-webkit-scrollbar-thumb,#twSnipe #savedListContainer::-webkit-scrollbar-thumb{background:#a67c52;border-radius:4px;border:2px solid #f3eadb;}'+
            '#twSnipe textarea{overflow:auto !important;resize:vertical !important;}'+
            '.tw-resize-right{position:absolute;top:0;right:0;width:7px;height:100%;cursor:ew-resize;z-index:10;}'+
            '.tw-resize-left{position:absolute;top:0;left:0;width:7px;height:100%;cursor:ew-resize;z-index:10;}'+
            '.tw-resize-bottom{position:absolute;bottom:0;left:0;width:100%;height:7px;cursor:ns-resize;z-index:10;}'+
            '.tw-resize-corner{position:absolute;bottom:0;right:0;width:14px;height:14px;cursor:nwse-resize;z-index:11;background:linear-gradient(135deg,transparent 50%,#8a4500 50%);border-bottom-right-radius:8px;opacity:0.75;}'+
            '.tw-resize-right:hover,.tw-resize-left:hover,.tw-resize-bottom:hover,.tw-resize-corner:hover{opacity:1;background-color:rgba(138,69,0,0.12);}'+
            '.tw-help-tab{background:#ede1cc;color:#592c00;border:1px solid #d4c4a8;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;border-radius:4px;}'+
            '.tw-help-tab.active{background:#8a4500;color:#fff;border-color:#6b3400;}'
        ).appendTo('head');
    }

    let srvDate=new Date().toLocaleDateString('ru-RU');
    let urlParams = new URLSearchParams(window.location.search);
    let sitterParam = urlParams.get('t') ? 't=' + urlParams.get('t') + '&' : '';
    const coordinateRegex = /\d{1,3}\|\d{1,3}/g;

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
    let panelWidth = cachedData.panelWidth || null;
    let panelHeight = cachedData.panelHeight || null;
    let panelLeft = cachedData.panelLeft || null;
    let panelTop = cachedData.panelTop || null;

    window.twWorldPlayers = window.twWorldPlayers || null;
    window.twWorldPlayerAlly = window.twWorldPlayerAlly || null;
    window.twWorldAllyTags = window.twWorldAllyTags || null;
    window.twWorldVillages = window.twWorldVillages || null;
    window.twWorldPlayerPoints = window.twWorldPlayerPoints || null;
    window.twReservationsMap = window.twReservationsMap || null;

    function formatPoints(num) {
        return Number(num || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    }

    function getAttackWindowRange(points, mode, customRatioVal, casualPctVal) {
        points = Number(points) || 0;
        if (mode === 'off') return { min: 0, max: Infinity };
        if (mode === '20_1') return { min: Math.ceil(points / 20), max: points * 20 };
        if (mode === 'custom') {
            const f = parseFloat(customRatioVal) || 20;
            return { min: Math.ceil(points / f), max: points * f };
        }
        if (mode === 'casual') {
            const pct = (parseFloat(casualPctVal) || 20) / 100;
            // процент считается от очков меньшего игрока
            const k = 100 + Math.round(pct * 100);
            return { min: Math.ceil(points * 100 / k), max: Math.floor(points * k / 100) };
        }
        return { min: 0, max: Infinity };
    }

    function canAttackByRatio(ownPoints, enemyPoints, isBarbarian) {
        if (!$('#ratioFilterToggle').is(':checked')) return true;
        let mode = $('#twRatioMode').val();
        if (mode === 'off') return true;
        if (isBarbarian) return true;

        ownPoints = Number(ownPoints) || 0;
        enemyPoints = Number(enemyPoints) || 0;
        if (ownPoints <= 0 || enemyPoints <= 0) return false;

        let range = getAttackWindowRange(ownPoints, mode, $('#twCustomRatioVal').val(), $('#twCasualPctVal').val());
        return enemyPoints >= range.min && enemyPoints <= range.max;
    }

    function getPanelStyles(mobile) {
        if (mobile) {
            return {
                position:'fixed',
                top: panelTop || '10px',
                left: panelLeft || '2vw',
                right:'auto', bottom:'auto', transform:'none',
                zIndex:999999, background:'#fcf8f2', border:'1px solid #d4c4a8', borderRadius:'8px',
                boxShadow:'0 5px 15px rgba(0,0,0,0.3)', padding:'0',
                width: panelWidth || '96vw', maxWidth:'99vw',
                minWidth:'300px', height: panelHeight || '88vh', minHeight:'260px',
                overflow:'hidden', display:'flex', flexDirection:'column',
                fontFamily:'-apple-system, BlinkMacSystemFont, sans-serif', color:'#2c2c2c'
            };
        }
        return {
            position:'fixed',
            top: panelTop || '30px',
            left: panelLeft || 'auto',
            right: panelLeft ? 'auto' : '16px',
            bottom:'auto', transform:'none',
            zIndex:999999, background:'#fcf8f2', border:'1px solid #d4c4a8', borderRadius:'10px',
            boxShadow:'0 10px 25px rgba(0,0,0,0.2)', padding:'0',
            width: panelWidth || '840px', maxWidth:'98vw',
            minWidth:'420px', height: panelHeight || '92vh', minHeight:'280px',
            overflow:'hidden', display:'flex', flexDirection:'column',
            fontFamily:'-apple-system, BlinkMacSystemFont, sans-serif', color:'#2c2c2c'
        };
    }

    p=$('<div>').attr('id','twSnipe').css(getPanelStyles(isMobileMode)).html(
        '<div class="tw-resize-left" title="Потяните для расширения влево"></div>'+
        '<div class="tw-resize-right" title="Потяните для расширения вправо"></div>'+
        '<div class="tw-resize-bottom" title="Потяните для увеличения высоты"></div>'+
        '<div class="tw-resize-corner" title="Потяните для изменения ширины и высоты"></div>'+

        '<div id="twSnipeHeader" style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px 6px;border-bottom:2px solid #e6d8c3;cursor:move;user-select:none;background:#fcf8f2;flex-shrink:0;gap:8px;">'+
        '<h3 style="margin:0;color:#6b3400;font-size:13px;font-weight:700;white-space:nowrap;">⚔️ Мульти-Планировщик v9.56 🤡(<span id="modeTitleLbl">'+(isMobileMode?'МОБИЛЬНЫЙ':'PRO')+'</span>)</h3>'+
        '<button id="openHelpModalBtn" type="button" style="background:#f3eadb;color:#592c00;border:1px solid #c7b299;padding:2px 10px;font-size:11px;cursor:pointer;border-radius:4px;font-weight:700;white-space:nowrap;">📖 Описание</button>'+
        '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">'+
        '<button id="expandWidthBtn" type="button" title="Шире / Уже" style="background:#8a4500;color:#fff;border:none;padding:1px 6px;font-size:10px;cursor:pointer;border-radius:3px;font-weight:700;">↔</button>'+
        '<button id="expandHeightBtn" type="button" title="Выше / Ниже" style="background:#592c00;color:#fff;border:none;padding:1px 6px;font-size:10px;cursor:pointer;border-radius:3px;font-weight:700;">↕</button>'+
        '<label style="font-size:10px;color:#592c00;font-weight:bold;cursor:pointer;white-space:nowrap;"><input type="checkbox" id="mobileModeToggle" '+(isMobileMode?'checked':'')+'> 📱 Мобил.</label>'+
        '<span id="closeMainPanelBtn" style="cursor:pointer;color:#8c7355;font-size:16px;font-weight:bold;padding:0 4px;" title="Закрыть">&times;</span>'+
        '</div>'+
        '</div>'+

        '<div id="twSnipeBody" style="flex:1;overflow-y:scroll;overflow-x:hidden;padding:8px 12px 14px;box-sizing:border-box;">'+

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
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;flex-wrap:wrap;gap:6px;">'+
        '<b style="font-size:10px;color:#1b5e20;">⚖️ Фильтр соотношения очков:</b>'+
        '<div style="display:flex;gap:10px;align-items:center;">'+
        '<label style="font-size:9px;color:#b71c1c;cursor:pointer;font-weight:bold;"><input type="checkbox" id="hideReservationsToggle" style="margin-right:3px;"> Убирать бронь</label>'+
        '<label style="font-size:9px;color:#1b5e20;cursor:pointer;font-weight:bold;"><input type="checkbox" id="ratioFilterToggle" checked style="margin-right:3px;"> Включить проверку</label>'+
        '</div>'+
        '</div>'+
        '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">'+
        '<select id="twRatioMode" style="font-size:9px;padding:2px;border:1px solid #81c784;border-radius:3px;background:#fff;">'+
        '<option value="20_1">20 к 1 (Стандарт)</option>'+
        '<option value="casual" selected>Казуал (% от меньшего)</option>'+
        '<option value="custom">Свой коэфф. (X к 1)</option>'+
        '<option value="off">Без лимита</option>'+
        '</select>'+
        '<div id="twCustomRatioBox" style="display:none;align-items:center;gap:3px;font-size:9px;">Коэфф: <input type="number" id="twCustomRatioVal" value="20" min="1" max="100" style="width:35px;font-size:9px;text-align:center;"></div>'+
        '<div id="twCasualPctBox" style="display:none;align-items:center;gap:3px;font-size:9px;">%: <input type="number" id="twCasualPctVal" value="20" min="1" max="100" style="width:35px;font-size:9px;text-align:center;"></div>'+
        '<span id="twRatioRangeHint" style="font-size:9px;color:#1b5e20;font-weight:600;"></span>'+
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

        '<div style="margin-bottom:6px;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:10px;color:#4a3b2c;">🎯 Цели (общий список):</b>'+
        '<div style="display:flex;gap:4px;">'+
        '<button id="clearTargetsBtn" style="background:#d32f2f;color:#fff;border:none;padding:1px 5px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Очистить</button>'+
        '<button id="checkCoordsBtn" style="background:#f9a825;color:#2c2c2c;border:1px solid #c79100;padding:1px 6px;font-size:9px;cursor:pointer;border-radius:3px;font-weight:700;">🟡 Проверить цели</button>'+
        '</div>'+
        '</div>'+
        '<textarea id="targetsCoord" placeholder="512|505..." style="width:100%;height:44px;box-sizing:border-box;font-size:10px;padding:3px;border:1px solid #c7b299;border-radius:3px;background:#fff;"></textarea>'+
        '<textarea id="startVillages" placeholder="Начальные деревни игроков, у которых деревень больше одной: 512|505 ..." style="display:none;margin-top:3px;width:100%;height:30px;box-sizing:border-box;font-size:10px;padding:3px;border:1px solid #c7b299;border-radius:3px;background:#fff;"></textarea>'+
        '</div>'+

        '<div style="display:flex;gap:6px;margin-bottom:6px;">'+
        '<div style="flex:1;min-width:0;background:#fffde7;border:1px solid #fbc02d;border-radius:5px;padding:5px;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;gap:4px;">'+
        '<b style="font-size:9px;color:#7f6000;white-space:nowrap;">🟡 Найдены свои (<span id="ownTribeCount">0</span>):</b>'+
        '<div style="display:flex;gap:3px;flex-shrink:0;">'+
        '<button id="clearOwnTribeBtn" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Очистить</button>'+
        '<button id="copyOwnTribeBtn" style="background:#f9a825;color:#2c2c2c;border:1px solid #c79100;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:700;">Копировать</button>'+
        '</div>'+
        '</div>'+
        '<div id="coordCheckPreview" style="font-size:9px;height:62px;overflow:auto;resize:vertical;background:#fffdf2;padding:3px;border:1px solid #e6c200;border-radius:2px;color:#666;">Нажмите «Проверить цели».</div>'+
        '</div>'+
        '<div style="flex:1;min-width:0;background:#f1f8e9;border:1px solid #9ccc65;border-radius:5px;padding:5px;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;gap:4px;">'+
        '<b style="font-size:9px;color:#33691e;white-space:nowrap;">✅ Отсеянные цели без своих (<span id="filteredTargetsCount">0</span>):</b>'+
        '<div style="display:flex;gap:3px;flex-shrink:0;">'+
        '<button id="clearFilteredTargetsBtn" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Очистить</button>'+
        '<button id="copyFilteredTargetsBtn" style="background:#558b2f;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:700;">Копировать</button>'+
        '</div>'+
        '</div>'+
        '<textarea id="filteredTargetsExport" style="width:100%;height:62px;font-size:9px;box-sizing:border-box;padding:3px;border:1px solid #aed581;border-radius:2px;background:#fff;" placeholder="Чистые координаты без жёлтых..."></textarea>'+
        '</div>'+
        '</div>'+

        '<div style="display:flex;gap:6px;margin-bottom:6px;">'+
        '<div style="flex:1;min-width:0;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;gap:4px;">'+
        '<b style="font-size:10px;color:#4a3b2c;white-space:nowrap;">🏰 Источники дворов:</b>'+
        '<div style="display:flex;gap:3px;flex-shrink:0;">'+
        '<button id="clearYardsSrcBtn" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Очистить</button>'+
        '<button id="copyYardsSrcBtn" style="background:#8a4500;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '</div>'+
        '<textarea id="yardsSource" placeholder="513|425..." style="width:100%;height:42px;box-sizing:border-box;font-size:10px;padding:3px;border:1px solid #c7b299;border-radius:3px;background:#fff;"></textarea></div>'+
        '<div style="flex:1;min-width:0;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;gap:4px;">'+
        '<b style="font-size:10px;color:#4a3b2c;white-space:nowrap;">⚔️ Источники оффа (Свои по никам):</b>'+
        '<div style="display:flex;gap:3px;flex-shrink:0;">'+
        '<button id="clearOffsSrcBtn" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Очистить</button>'+
        '<button id="copyOffsSrcBtn" style="background:#2e7d32;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '</div>'+
        '<textarea id="offsSource" placeholder="513|425..." style="width:100%;height:42px;box-sizing:border-box;font-size:10px;padding:3px;border:1px solid #c7b299;border-radius:3px;background:#fff;"></textarea></div>'+
        '</div>'+

        '<div style="display:flex;gap:6px;margin-bottom:6px;">'+
        '<div style="flex:1;min-width:0;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;gap:4px;">'+
        '<b style="font-size:9px;color:#592c00;white-space:nowrap;">🏰 Распределение дворов:</b>'+
        '<div style="display:flex;gap:3px;flex-shrink:0;">'+
        '<button id="clearYardAllocBtn" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Очистить</button>'+
        '<button id="copyYardAllocBtn" style="background:#8a4500;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '</div>'+
        '<textarea id="yardAllocExport" style="width:100%;height:42px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="[saiz] Двор ➔ Цель..."></textarea>'+
        '</div>'+
        '<div style="flex:1;min-width:0;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;gap:4px;">'+
        '<b style="font-size:9px;color:#b71c1c;white-space:nowrap;">🚫 Нет пары / Вне плана (<span id="unplannedCount">0</span>):</b>'+
        '<div style="display:flex;gap:3px;flex-shrink:0;">'+
        '<button id="clearUnplannedBtn" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Очистить</button>'+
        '<button id="copyUnplannedBtn" style="background:#b71c1c;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '</div>'+
        '<textarea id="unplannedExport" style="width:100%;height:42px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="Цели без пары по очкам, бронь или вне плана..."></textarea>'+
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
        '<div style="display:flex;align-items:center;"><input type="checkbox" id="skipOwnTribeTargetsToggle" checked style="margin-right:4px;cursor:pointer;"><label for="skipOwnTribeTargetsToggle" style="font-size:9px;font-weight:700;color:#7f6000;cursor:pointer;">🟡 Пропускать своё племя</label></div>'+
        '<div style="display:flex;align-items:center;"><input type="checkbox" id="skipStartVillages" style="margin-right:4px;cursor:pointer;"><label for="skipStartVillages" style="font-size:9px;font-weight:700;color:#7f6000;cursor:pointer;">🏠 Начальные деревни захватывать нельзя (дворы на них не слать)</label></div>'+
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
        '<div style="flex:1;min-width:0;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:10px;color:#592c00;">Найденные:</b>'+
        '<button id="clearCalculatedBtn" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Очистить</button>'+
        '</div>'+
        '<div id="snipeSt" style="font-size:10px;background:#fff;padding:5px;border:1px solid #d4c4a8;border-radius:4px;height:130px;overflow:auto;resize:vertical;">Выберите этап расчета.</div>'+
        '</div>'+
        '<div style="flex:1;min-width:0;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:10px;color:#592c00;">Сохран (<span id="savedCount">0</span>):</b>'+
        '<div>'+
        '<button id="saveAllRoutes" style="background:#2e7d32;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;margin-right:2px;">Всё</button>'+
        '<button id="clearAllSaved" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Очистить</button>'+
        '</div>'+
        '</div>'+
        '<div id="savedListContainer" style="font-size:10px;background:#fff;padding:5px;border:1px solid #d4c4a8;border-radius:4px;height:130px;overflow:auto;resize:vertical;">Пока пусто.</div>'+
        '</div>'+
        '</div>'+

        '<div style="display:flex;gap:6px;margin-bottom:6px;">'+
        '<div style="flex:1;min-width:0;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:9px;color:#2e7d32;">📦 Неиспользованный офф (<span id="reserveCount">0</span>):</b>'+
        '<button id="copyReserveBtn" style="background:#2e7d32;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '<textarea id="reserveOffsExport" style="width:100%;height:38px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="Остаток оффов..."></textarea>'+
        '</div>'+
        '<div style="flex:1;min-width:0;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:9px;color:#b71c1c;">🚫 Не подошли по времени/БД (<span id="unfitCount">0</span>):</b>'+
        '<button id="copyUnfitCoordsBtn" style="background:#b71c1c;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '<textarea id="unfitCoordsExport" style="width:100%;height:38px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="Превысившие лимит времени или низкий БД..."></textarea>'+
        '</div>'+
        '</div>'+

        '<div style="display:flex;gap:6px;">'+
        '<div style="flex:1;min-width:0;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:9px;color:#592c00;">BB-код:</b>'+
        '<button id="copyExportBtn" style="background:#8a4500;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '<textarea id="snipeExport" style="width:100%;height:38px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="BB-код..."></textarea>'+
        '</div>'+
        '<div style="flex:1;min-width:0;background:#f3eadb;padding:5px;border-radius:5px;border:1px solid #e3d2bd;">'+
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'+
        '<b style="font-size:9px;color:#8a4500;">🏰 Неиспользованные дворы (<span id="unplannedYardsCount">0</span>):</b>'+
        '<button id="copyUnplannedYardsBtn" style="background:#8a4500;color:#fff;border:none;padding:1px 4px;font-size:8px;cursor:pointer;border-radius:2px;font-weight:600;">Копировать</button>'+
        '</div>'+
        '<textarea id="unplannedYardsExport" style="width:100%;height:38px;font-size:8px;box-sizing:border-box;padding:2px;border:1px solid #c7b299;border-radius:2px;background:#fff;" placeholder="Координата — причина..."></textarea>'+
        '</div>'+
        '</div>'+

        '</div>'
    );
    $('body').append(p);

    let helpModal = $('<div>').attr('id','twSnipeHelpModal').css({
        display:'none', position:'fixed', top:'70px', left:'50%', transform:'translateX(-50%)',
        zIndex:1000000, width:'680px', maxWidth:'94vw', height:'76vh', minWidth:'320px', minHeight:'240px',
        background:'#fcf8f2', border:'2px solid #8a4500', borderRadius:'10px',
        boxShadow:'0 16px 40px rgba(0,0,0,0.45)', overflow:'hidden', flexDirection:'column',
        fontFamily:'-apple-system, BlinkMacSystemFont, sans-serif', color:'#2c2c2c'
    }).html(
        '<div class="tw-resize-right"></div>'+
        '<div class="tw-resize-bottom"></div>'+
        '<div class="tw-resize-corner"></div>'+
        '<div id="twHelpHeader" style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:#f3eadb;border-bottom:2px solid #d4c4a8;cursor:move;user-select:none;flex-shrink:0;">'+
        '<div style="display:flex;align-items:center;gap:8px;">'+
        '<b style="color:#592c00;font-size:13px;">📖 Описание планера</b>'+
        '<button type="button" class="tw-help-tab active" data-tab="features">Функционал</button>'+
        '<button type="button" class="tw-help-tab" data-tab="guide">Пошагово</button>'+
        '</div>'+
        '<span id="closeHelpModalBtn" style="cursor:pointer;color:#6b3400;font-size:18px;font-weight:bold;padding:0 4px;" title="Закрыть">&times;</span>'+
        '</div>'+
        '<div id="twHelpBody" style="flex:1;overflow-y:auto;padding:12px 16px;font-size:12px;line-height:1.5;">'+
        '<div id="twHelpTabFeatures">'+
        '<h4 style="margin:0 0 8px;color:#6b3400;">Функционал Мульти-Планировщика</h4>'+
        '<ol style="margin:0;padding-left:18px;">'+
        '<li style="margin-bottom:6px;"><b>Интерфейс, окна и адаптивность</b> — открывается поверх «Обзора деревень» (вкладка «Войска»), перетаскивается за шапку, поддерживает мобильный режим, ручное масштабирование и быстрое расширение по ширине/высоте, сохраняя размеры, позиции и данные в <code>localStorage</code>.</li>'+
        '<li style="margin-bottom:6px;"><b>Серверное время и коррекция часов</b> — отображает текущее время сервера с ручной коррекцией в часах (<code>-</code> / <code>+</code> или ввод числа) для пересчёта отправки и прихода.</li>'+
        '<li style="margin-bottom:6px;"><b>Загрузка данных мира и броней</b> — подтягивает списки игроков, племён, деревень, очков и бронирований, кэшируя их на время сессии.</li>'+
        '<li style="margin-bottom:6px;"><b>Фильтр соотношения очков и брони</b> — отсеивает цели по правилам соотношения (<code>20 к 1</code>, казуал в <code>±%</code>, свой коэффициент <code>X к 1</code> или без лимита) и скрывает забронированные деревни.</li>'+
        '<li style="margin-bottom:6px;"><b>Проверка целей и отсев своего племени</b> — сверяет координаты из общего списка с племенем источников, показывает совпадения чипами («Найдены свои») и формирует очищенный список целей.</li>'+
        '<li style="margin-bottom:6px;"><b>Настройка параметров волн и шаблонов войск</b> — задаёт скорость мира, лимиты атак на цель и с одного источника (дворы и офф), юнит, тип атаки и минимальные шаблоны войск (с поддержкой миров с лучниками).</li>'+
        '<li style="margin-bottom:6px;"><b>Ограничения по пути, БД и ночному бонусу</b> — учитывает максимальные часы пути, минимальный процент боевого духа и запрет отправки в указанный ночной интервал.</li>'+
        '<li style="margin-bottom:6px;"><b>Двухэтапное распределение атак</b> — Этап 1 распределяет дворов, Этап 2 привязывает офф с равномерным чередованием между игроками/источниками; есть режимы «Строго по списку», «Без дублей целей» и «Без дублей источников».</li>'+
        '<li style="margin-bottom:6px;"><b>Списки результатов, остатков и экспорт в BB-код</b> — выводит маршруты с ссылками на площадь и сохранением, списки остатков/невошедших целей и готовый BB-код таблицы.</li>'+
        '</ol>'+
        '</div>'+
        '<div id="twHelpTabGuide" style="display:none;">'+
        '<h4 style="margin:0 0 8px;color:#6b3400;">Как пользоваться поэтапно</h4>'+
        '<ol style="margin:0;padding-left:18px;">'+
        '<li style="margin-bottom:6px;"><b>Подготовка и запуск:</b> откройте «Обзор деревень» (вкладка «Войска»), запустите скрипт.</li>'+
        '<li style="margin-bottom:6px;"><b>Правила мира и фильтры:</b> укажите «Скорость», лимиты «На цель» и «С ист.», фильтры очков/брони и «Луки».</li>'+
        '<li style="margin-bottom:6px;"><b>Координаты и проверка:</b> вставьте цели и нажмите «🟡 Проверить цели».</li>'+
        '<li style="margin-bottom:6px;"><b>Этап 1 и Этап 2:</b> распределите дворов и офф, затем сохраните маршруты и скопируйте BB-код.</li>'+
        '</ol>'+
        '</div>'+
        '</div>'
    );
    $('body').append(helpModal);

    $('#openHelpModalBtn').on('click', function(e){
        e.stopPropagation();
        let m = $('#twSnipeHelpModal');
        if(m.is(':visible')) m.hide();
        else m.css({ display:'flex', transform:'none', left: Math.max(12, Math.round((window.innerWidth - m.outerWidth()) / 2)) + 'px', top: '64px' });
    });
    $('#closeHelpModalBtn').on('click', function(){ $('#twSnipeHelpModal').hide(); });
    $('#closeMainPanelBtn').on('click', function(){ $('#twSnipeHelpModal').hide(); $('#twSnipe').hide(); });

    helpModal.on('click', '.tw-help-tab', function(){
        let tab = $(this).data('tab');
        $('.tw-help-tab').removeClass('active');
        $(this).addClass('active');
        $('#twHelpTabFeatures').toggle(tab === 'features');
        $('#twHelpTabGuide').toggle(tab === 'guide');
        $('#twHelpBody').scrollTop(0);
    });

    let helpDrag = null;
    $('#twHelpHeader').on('mousedown touchstart', function(e){
        if($(e.target).is('button, span')) return;
        let cx = e.clientX || (e.originalEvent.touches && e.originalEvent.touches[0].clientX);
        let cy = e.clientY || (e.originalEvent.touches && e.originalEvent.touches[0].clientY);
        let rect = helpModal[0].getBoundingClientRect();
        helpModal.css({ left: rect.left + 'px', top: rect.top + 'px', transform: 'none' });
        helpDrag = { startX: cx, startY: cy, left: rect.left, top: rect.top };
        e.preventDefault();
    });

    let resizeState = null;
    $('body').on('mousedown touchstart', '#twSnipe .tw-resize-right, #twSnipe .tw-resize-left, #twSnipe .tw-resize-bottom, #twSnipe .tw-resize-corner, #twSnipeHelpModal .tw-resize-right, #twSnipeHelpModal .tw-resize-bottom, #twSnipeHelpModal .tw-resize-corner', function(e){
        let targetEl = $(this).closest('#twSnipeHelpModal').length ? $('#twSnipeHelpModal') : $('#twSnipe');
        let mode = $(this).hasClass('tw-resize-corner') ? 'both'
                 : $(this).hasClass('tw-resize-right') ? 'right'
                 : $(this).hasClass('tw-resize-left') ? 'left' : 'bottom';
        let clientX = e.clientX || (e.originalEvent.touches && e.originalEvent.touches[0].clientX);
        let clientY = e.clientY || (e.originalEvent.touches && e.originalEvent.touches[0].clientY);
        let rect = targetEl[0].getBoundingClientRect();
        resizeState = { target: targetEl, mode, startX: clientX, startY: clientY, left: rect.left, top: rect.top, width: rect.width, height: rect.height };
        targetEl.css({ left: rect.left + 'px', top: rect.top + 'px', right: 'auto', bottom: 'auto', transform: 'none' });
        e.preventDefault();
        e.stopPropagation();
    });

    $(document).on('mousemove touchmove', function(e){
        let clientX = e.clientX || (e.originalEvent.touches && e.originalEvent.touches[0].clientX);
        let clientY = e.clientY || (e.originalEvent.touches && e.originalEvent.touches[0].clientY);
        if(!clientX || !clientY) return;

        if(helpDrag){
            helpModal.css({
                left: Math.max(0, helpDrag.left + (clientX - helpDrag.startX)) + 'px',
                top: Math.max(0, helpDrag.top + (clientY - helpDrag.startY)) + 'px'
            });
            return;
        }
        if(!resizeState) return;
        let dx = clientX - resizeState.startX;
        let dy = clientY - resizeState.startY;
        let maxW = Math.floor(window.innerWidth * 0.99);
        let maxH = Math.floor(window.innerHeight * 0.98);
        let isMain = resizeState.target.attr('id') === 'twSnipe';

        if(resizeState.mode === 'right' || resizeState.mode === 'both'){
            let newW = Math.max(isMain ? 400 : 320, Math.min(maxW - resizeState.left, resizeState.width + dx));
            resizeState.target.css('width', newW + 'px');
            if(isMain) panelWidth = Math.round(newW) + 'px';
        }
        if(resizeState.mode === 'left' && isMain){
            let newW = Math.max(400, Math.min(resizeState.left + resizeState.width - 8, resizeState.width - dx));
            let newLeft = resizeState.left + (resizeState.width - newW);
            resizeState.target.css({ width: newW + 'px', left: newLeft + 'px' });
            panelWidth = Math.round(newW) + 'px';
            panelLeft = Math.round(newLeft) + 'px';
        }
        if(resizeState.mode === 'bottom' || resizeState.mode === 'both'){
            let newH = Math.max(240, Math.min(maxH - resizeState.top, resizeState.height + dy));
            resizeState.target.css('height', newH + 'px');
            if(isMain) panelHeight = Math.round(newH) + 'px';
        }
    });

    $(document).on('mouseup touchend', function(){
        helpDrag = null;
        if(resizeState){
            resizeState = null;
            saveStateToCache();
        }
    });

    $('#expandWidthBtn').click(function(){
        let rect = p[0].getBoundingClientRect();
        let maxW = Math.floor(window.innerWidth * 0.97);
        let nextW = rect.width < 1100 ? Math.min(1320, maxW) : 840;
        let nextLeft = Math.max(8, Math.min(window.innerWidth - nextW - 8, rect.left));
        panelWidth = nextW + 'px';
        panelLeft = nextLeft + 'px';
        p.css({ width: panelWidth, left: panelLeft, right: 'auto', transform: 'none' });
        saveStateToCache();
    });

    $('#expandHeightBtn').click(function(){
        let rect = p[0].getBoundingClientRect();
        let maxH = Math.floor(window.innerHeight * 0.96);
        let nextH = rect.height < maxH - 40 ? maxH : Math.floor(window.innerHeight * 0.72);
        let nextTop = Math.max(8, Math.min(window.innerHeight - nextH - 8, rect.top));
        panelHeight = nextH + 'px';
        panelTop = nextTop + 'px';
        p.css({ height: panelHeight, top: panelTop, bottom: 'auto' });
        saveStateToCache();
    });

    function copyTextArea(id, emptyMsg) {
        let t = document.getElementById(id);
        if (!t || !t.value.trim()) return alert(emptyMsg || 'Нет данных');
        t.select();
        document.execCommand('copy');
        alert('Скопировано!');
    }

    function updateServerClock() {
        let offsetH = parseFloat($('#timeOffsetInput').val()) || 0;
        let now = new Date();
        let adjustedTime = new Date(now.getTime() + (offsetH * 3600000));
        $('#serverClockDisplay').text(
            String(adjustedTime.getUTCHours()).padStart(2, '0') + ':' +
            String(adjustedTime.getUTCMinutes()).padStart(2, '0') + ':' +
            String(adjustedTime.getUTCSeconds()).padStart(2, '0')
        );
    }
    setInterval(updateServerClock, 1000);
    updateServerClock();

    $('#offsetPlus').click(function(){ let val = parseFloat($('#timeOffsetInput').val()) || 0; if(val < 12) $('#timeOffsetInput').val(val + 1).trigger('change'); });
    $('#offsetMinus').click(function(){ let val = parseFloat($('#timeOffsetInput').val()) || 0; if(val > -12) $('#timeOffsetInput').val(val - 1).trigger('change'); });

    function updateRatioRangeHint() {
        let mode = $('#twRatioMode').val();
        let myPts = (window.twWorldPlayerPoints && window.twWorldPlayerPoints[String(game_data.player.id)]) || 0;
        if (mode === 'off' || !myPts) { $('#twRatioRangeHint').text(''); return; }
        let r = getAttackWindowRange(myPts, mode, $('#twCustomRatioVal').val(), $('#twCasualPctVal').val());
        $('#twRatioRangeHint').text(`Твоё окно: ${formatPoints(r.min)} — ${formatPoints(r.max)} очк.`);
    }

    $('#twCasualPctBox').show();
    $('#twRatioMode').change(function(){
        let val = $(this).val();
        $('#twCustomRatioBox').toggle(val === 'custom');
        $('#twCasualPctBox').toggle(val === 'casual');
        updateRatioRangeHint();
        saveStateToCache();
    });
    $('#twCustomRatioVal, #twCasualPctVal').on('input change', updateRatioRangeHint);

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
        let cfg = $('#worldArchersToggle').is(':checked') ? unitsConfigWithArchers : unitsConfigWithoutArchers;

        let ySelect = $('#yardsUnit'), oSelect = $('#offsUnit');
        ySelect.empty(); oSelect.empty();
        cfg.forEach(u => {
            ySelect.append('<option value="'+u.key+'">'+u.name+'</option>');
            oSelect.append('<option value="'+u.key+'">'+u.name+'</option>');
        });
        ySelect.val(curYardsUnit); oSelect.val(curOffsUnit);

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
        if ($(e.target).is('span, input, label, button')) return;
        isDragging = true;
        let clientX = e.clientX || (e.originalEvent.touches && e.originalEvent.touches[0].clientX);
        let clientY = e.clientY || (e.originalEvent.touches && e.originalEvent.touches[0].clientY);
        startX = clientX; startY = clientY;
        let rect = p[0].getBoundingClientRect();
        initialLeft = rect.left; initialTop = rect.top;
        p.css({right: 'auto', bottom: 'auto', transform: 'none', left: initialLeft + 'px', top: initialTop + 'px'});
        e.preventDefault();
    });
    $(document).on('mousemove touchmove', function(e) {
        let clientX = e.clientX || (e.originalEvent.touches && e.originalEvent.touches[0].clientX);
        let clientY = e.clientY || (e.originalEvent.touches && e.originalEvent.touches[0].clientY);
        if (!clientX || !clientY || !isDragging) return;
        let newLeft = Math.max(0, initialLeft + (clientX - startX));
        let newTop = Math.max(0, initialTop + (clientY - startY));
        panelLeft = Math.round(newLeft) + 'px';
        panelTop = Math.round(newTop) + 'px';
        p.css({ left: panelLeft, top: panelTop });
    });
    $(document).on('mouseup touchend', function() { if(isDragging){ isDragging = false; saveStateToCache(); } });

    if(cachedData.targetsCoord) $('#targetsCoord').val(cachedData.targetsCoord);
    if(cachedData.yardsSource) $('#yardsSource').val(cachedData.yardsSource);
    if(cachedData.offsSource) $('#offsSource').val(cachedData.offsSource);
    if(cachedData.startVillages) $('#startVillages').val(cachedData.startVillages);
    // По умолчанию включено только на Казуал 11, на других мирах выключено.
    $('#skipStartVillages').prop('checked', cachedData.skipStartVillages !== undefined ? cachedData.skipStartVillages : /^rup11\./.test(window.location.hostname));
    let showStartField = () => $('#startVillages').toggle($('#skipStartVillages').is(':checked'));
    $('#skipStartVillages').on('change', showStartField);
    showStartField();
    if(cachedData.filteredTargetsExport) {
        $('#filteredTargetsExport').val(cachedData.filteredTargetsExport);
        $('#filteredTargetsCount').text(cachedData.filteredTargetsExport.split(/\s+/).filter(Boolean).length);
    }
    if(cachedData.yardAllocExport) $('#yardAllocExport').val(cachedData.yardAllocExport);
    if(cachedData.unplannedExport) {
        $('#unplannedExport').val(cachedData.unplannedExport);
        $('#unplannedCount').text(cachedData.unplannedExport.split('\n').map(s=>s.trim()).filter(Boolean).length);
    }
    if(cachedData.unplannedYardsExport) {
        $('#unplannedYardsExport').val(cachedData.unplannedYardsExport);
        $('#unplannedYardsCount').text(cachedData.unplannedYardsExport.split('\n').map(s=>s.trim()).filter(Boolean).length);
    }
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
    if(cachedData.skipOwnTribeTargetsToggle !== undefined) $('#skipOwnTribeTargetsToggle').prop('checked', cachedData.skipOwnTribeTargetsToggle);
    if(cachedData.skipAlreadySavedSources !== undefined) $('#skipAlreadySavedSources').prop('checked', cachedData.skipAlreadySavedSources);
    if(cachedData.coordMode !== undefined) $('#snipeCoordMode').prop('checked', cachedData.coordMode);
    if(cachedData.uniqueTargetsToggle !== undefined) $('#uniqueTargetsToggle').prop('checked', cachedData.uniqueTargetsToggle);
    if(cachedData.ratioFilterToggle !== undefined) $('#ratioFilterToggle').prop('checked', cachedData.ratioFilterToggle);
    if(cachedData.hideReservationsToggle !== undefined) $('#hideReservationsToggle').prop('checked', cachedData.hideReservationsToggle);
    if(cachedData.twRatioMode) { $('#twRatioMode').val(cachedData.twRatioMode).trigger('change'); }
    if(cachedData.twCustomRatioVal) $('#twCustomRatioVal').val(cachedData.twCustomRatioVal);
    if(cachedData.twCasualPctVal) $('#twCasualPctVal').val(cachedData.twCasualPctVal);

    function saveStateToCache() {
        let collectUnits = prefix => {
            let obj = {};
            let cfg = $('#worldArchersToggle').is(':checked') ? unitsConfigWithArchers : unitsConfigWithoutArchers;
            cfg.forEach(u => { let val = $('#'+prefix+'U_'+u.key).val(); if(val !== undefined) obj[u.key] = val || 0; });
            return obj;
        };
        let state = {
            targetsCoord: $('#targetsCoord').val(), yardsSource: $('#yardsSource').val(),
            startVillages: $('#startVillages').val(), skipStartVillages: $('#skipStartVillages').is(':checked'),
            offsSource: $('#offsSource').val(), filteredTargetsExport: $('#filteredTargetsExport').val(),
            yardAllocExport: $('#yardAllocExport').val(), unplannedExport: $('#unplannedExport').val(),
            unplannedYardsExport: $('#unplannedYardsExport').val(),
            yardsTime: $('#yardsTime').val(), yardsDate: $('#yardsDate').val(),
            offsTime: $('#offsTime').val(), offsDate: $('#offsDate').val(),
            yardsUnit: $('#yardsUnit').val(), yardsType: $('#yardsType').val(),
            offsUnit: $('#offsUnit').val(), offsType: $('#offsType').val(),
            worldSpeed: $('#worldSpeed').val(), attacksPerTarget: $('#snipeAttacksPerTarget').val(),
            maxAttacksPerSource: $('#maxAttacksPerSource').val(), yardsAttacksPerTarget: $('#yardsAttacksPerTarget').val(),
            maxYardsAttacksPerSource: $('#maxYardsAttacksPerSource').val(),
            maxTravelTimeToggle: $('#maxTravelTimeToggle').is(':checked'), maxTravelHours: $('#maxTravelHours').val(),
            maxOffsTravelTimeToggle: $('#maxOffsTravelTimeToggle').is(':checked'), maxOffsTravelHours: $('#maxOffsTravelHours').val(),
            minBdYardsToggle: $('#minBdYardsToggle').is(':checked'), minBdYardsVal: $('#minBdYardsVal').val(),
            minBdOffsToggle: $('#minBdOffsToggle').is(':checked'), minBdOffsVal: $('#minBdOffsVal').val(),
            noNightSend: $('#noNightSend').is(':checked'), nightStart: $('#nightStart').val(), nightEnd: $('#nightEnd').val(),
            skipOwnTribeTargetsToggle: $('#skipOwnTribeTargetsToggle').is(':checked'),
            skipAlreadySavedSources: $('#skipAlreadySavedSources').is(':checked'), coordMode: $('#snipeCoordMode').is(':checked'),
            uniqueTargetsToggle: $('#uniqueTargetsToggle').is(':checked'),
            ratioFilterToggle: $('#ratioFilterToggle').is(':checked'), hideReservationsToggle: $('#hideReservationsToggle').is(':checked'),
            twRatioMode: $('#twRatioMode').val(), twCustomRatioVal: $('#twCustomRatioVal').val(), twCasualPctVal: $('#twCasualPctVal').val(),
            mobileMode: $('#mobileModeToggle').is(':checked'), hasArchers: $('#worldArchersToggle').is(':checked'),
            calcWithYards: $('#calcWithYardsToggle').is(':checked'), calcWithOffs: $('#calcWithOffsToggle').is(':checked'),
            timeOffsetHours: $('#timeOffsetInput').val(),
            panelWidth: panelWidth, panelHeight: panelHeight, panelLeft: panelLeft, panelTop: panelTop,
            yardsUnits: collectUnits('y'), offsUnits: collectUnits('o'),
            savedRoutes: window.twSavedRoutes, lastCalculatedRoutes: window.lastCalculatedRoutes
        };
        localStorage.setItem('twSnipeCache', JSON.stringify(state));
    }

    if(window.lastCalculatedRoutes && window.lastCalculatedRoutes.length > 0) renderCalculatedUI(window.lastCalculatedRoutes);
    $('#twSnipe').on('input change', 'input, textarea, select', function(){ saveStateToCache(); });

    $('#clearCacheBtn').click(function(){
        localStorage.removeItem('twSnipeCache');
        window.twWorldPlayers = null; window.twWorldPlayerAlly = null; window.twWorldAllyTags = null;
        window.twWorldVillages = null; window.twWorldPlayerPoints = null; window.twReservationsMap = null;
        $('#startVillages, #targetsCoord, #yardsSource, #offsSource, #filteredTargetsExport, #unfitCoordsExport, #reserveOffsExport, #yardAllocExport, #unplannedExport, #unplannedYardsExport').val('');
        $('#coordCheckPreview').text('Нажмите «Проверить цели».');
        $('#snipeAttacksPerTarget').val('3'); $('#maxAttacksPerSource').val('1');
        $('#yardsAttacksPerTarget').val('1'); $('#maxYardsAttacksPerSource').val('1');
        $('#worldSpeed').val('1.0'); $('#timeOffsetInput').val('0');
        $('#ownTribeCount, #filteredTargetsCount, #unfitCount, #reserveCount, #unplannedCount, #unplannedYardsCount').text('0');
        window.twSavedRoutes = []; window.lastCalculatedRoutes = [];
        updateExportAndUI();
        $('#snipeSt').html('Кеш очищен.');
    });

    $('#clearTargetsBtn').click(function(){ $('#targetsCoord').val(''); saveStateToCache(); });
    $('#clearOwnTribeBtn').click(function(){ $('#coordCheckPreview').text('Нажмите «Проверить цели».'); $('#ownTribeCount').text('0'); saveStateToCache(); });
    $('#clearFilteredTargetsBtn').click(function(){ $('#filteredTargetsExport').val(''); $('#filteredTargetsCount').text('0'); saveStateToCache(); });
    $('#clearYardsSrcBtn').click(function(){ $('#yardsSource').val(''); saveStateToCache(); });
    $('#clearOffsSrcBtn').click(function(){ $('#offsSource').val(''); saveStateToCache(); });
    $('#clearYardAllocBtn').click(function(){ $('#yardAllocExport').val(''); saveStateToCache(); });
    $('#clearUnplannedBtn').click(function(){ $('#unplannedExport').val(''); $('#unplannedCount').text('0'); saveStateToCache(); });

    $('#copyYardsSrcBtn').click(function(){ copyTextArea('yardsSource', 'Нет источников дворов'); });
    $('#copyOffsSrcBtn').click(function(){ copyTextArea('offsSource', 'Нет источников оффа'); });

    $('#clearCalculatedBtn').click(function(){ window.lastCalculatedRoutes = []; saveStateToCache(); $('#snipeSt').html('Выберите этап расчета.'); });
    $('#copyOwnTribeBtn').click(function(){
        let chips = $('#coordCheckPreview .own-tribe-coord').map(function(){ return $(this).text().trim(); }).get();
        if (!chips.length) return alert('Совпадений с племенем источников нет');
        let tmp = document.createElement('textarea');
        tmp.value = chips.join(' ');
        document.body.appendChild(tmp); tmp.select(); document.execCommand('copy'); document.body.removeChild(tmp);
        alert('Скопировано!');
    });
    $('#copyFilteredTargetsBtn').click(function(){ copyTextArea('filteredTargetsExport', 'Нет отсеянных целей'); });
    $('#copyUnplannedYardsBtn').click(function(){ copyTextArea('unplannedYardsExport', 'Нет данных'); });
    $('#copyYardAllocBtn').click(function(){ copyTextArea('yardAllocExport', 'Нет данных'); });
    $('#copyUnplannedBtn').click(function(){ copyTextArea('unplannedExport', 'Нет данных'); });
    $('#copyUnfitCoordsBtn').click(function(){ copyTextArea('unfitCoordsExport', 'Нет данных'); });
    $('#copyReserveBtn').click(function(){ copyTextArea('reserveOffsExport', 'Нет данных'); });
    $('#copyExportBtn').click(function(){ copyTextArea('snipeExport', 'Нет данных'); });

    let parseUnitVal = s => {
        if(!s) return 0;
        let clean = s.trim().replace(/\./g,'').replace(/\s/g,'');
        let parts = clean.split('/');
        return parseInt((parts.length > 1 ? parts[1] : parts[0]).replace(/\D/g,''),10)||0;
    };

    let speeds = {spear:18,sword:22,axe:18,archer:18,spy:9,light:10,marcher:10,heavy:11,ram:30,catapult:30,knight:10,snob:35};

    function updateExportAndUI(){
        let container=$('#savedListContainer'), countSpan=$('#savedCount');
        countSpan.text(window.twSavedRoutes.length);
        saveStateToCache();
        if(window.twSavedRoutes.length===0){ container.html('Пока пусто.'); $('#snipeExport').val(''); return; }
        window.twSavedRoutes.sort((a,b)=>a.sendTimestamp-b.sendTimestamp);
        // Владельцы деревень нужны для ссылок присмотра; после загрузки таблица строится заново.
        if (!window.twWorldVillages) setTimeout(() => fetchWorldDataAndRun(updateExportAndUI), 0);
        let html='', bbTable='[table]\n[**]ID[||]Ник[||]Тип атаки[||]вид[||]откуда[||]куда[||]время отправки[||]время прихода[||]ссылка[||]присмотр[/**]\n';
        window.twSavedRoutes.forEach((item,index)=>{
            let idx=index+1, sourceOwnerName = item.sourceOwnerName || game_data.player.name;
            html+='<div style="border-bottom:1px solid #eee;padding:2px 0;display:flex;justify-content:space-between;align-items:center;"><span style="font-size:9px;"><b>'+idx+'. ['+sourceOwnerName+'] '+item.attackType+' ➔ Цель '+item.targetCoord+'</b> <span style="color:#b22222;">Отпр: '+item.sendTimeStr+'</span></span><button class="delSavedBtn" data-id="'+item.uniqueId+'" style="background:#d32f2f;color:#fff;border:none;padding:1px 4px;cursor:pointer;font-size:8px;border-radius:2px;">&times;</button></div>';
            // Обычная ссылка для хозяина, вторая с t=ID хозяина для того, кто за ним присматривает.
            let plainUrl = item.placeUrl.replace(/([?&])t=\d+&/, '$1');
            let village = (window.twWorldVillages || {})[item.coord];
            let owner = village && village.ownerId !== '0' ? village.ownerId : '';
            bbTable+='[*]' + idx + '[|]' + sourceOwnerName + '[|]' + item.attackType + '[|][unit]' + item.unitKey + '[/unit][|][coord]' + item.coord + '[/coord][|][coord]' + item.targetCoord + '[/coord][|][b]' + item.sendTimeStr + '[/b][|]' + item.arrTimeStr + '[|][url=' + plainUrl + ']Rally point[/url][|]' + (owner ? '[url=' + plainUrl + '&t=' + owner + ']Присмотр[/url]' : '—') + '[/*]\n';
        });
        bbTable+='[/table]';
        container.html(html); $('#snipeExport').val(bbTable);
    }

    $(document).on('click','.delSavedBtn',function(){ window.twSavedRoutes=window.twSavedRoutes.filter(item=>item.uniqueId!==$(this).attr('data-id')); updateExportAndUI(); });
    $('#clearAllSaved').click(function(){ window.twSavedRoutes=[]; updateExportAndUI(); });
    $('#saveAllRoutes').click(function(){
        if(!window.lastCalculatedRoutes || window.lastCalculatedRoutes.length === 0) return;
        window.lastCalculatedRoutes.forEach(routeObj => {
            if(!window.twSavedRoutes.some(item => item.coord === routeObj.coord && item.sendTimestamp === routeObj.sendTimestamp && item.targetCoord === routeObj.targetCoord)) window.twSavedRoutes.push(routeObj);
        });
        updateExportAndUI();
    });

    function parseCoordsFromText(text, forceUnique = null) {
        let results = [], cleanText = text.replace(/\[\/?coord\]/g, '').replace(/\[\/?b\]/g, '').replace(/\[\/?table\]/g, '');
        let regex = /(\d{3}\|\d{3})/g, match, isUnique = forceUnique !== null ? forceUnique : $('#uniqueTargetsToggle').is(':checked');
        while ((match = regex.exec(cleanText)) !== null) {
            let coord = match[1], parts = coord.split('|');
            if (!isUnique || !results.some(r => r.coord === coord)) results.push({ coord: coord, name: '', x: parseInt(parts[0], 10), y: parseInt(parts[1], 10) });
        }
        return results;
    }

    function parseYardAllocFromText(text) {
        let rows = [];
        text.split('\n').forEach(line => {
            let coordMatch = line.match(/(\d{3}\|\d{3})/g);
            if (coordMatch && coordMatch.length >= 1) {
                let targetCoord = coordMatch[coordMatch.length - 1];
                let nickMatch = line.match(/^\s*\[(.+)\]\s*Двор/) || line.match(/\[([^\]]+)\]/);
                let tParts = targetCoord.split('|');
                rows.push({ nick: (nickMatch ? nickMatch[1] : game_data.player.name).trim(), targetCoord: targetCoord, x: parseInt(tParts[0], 10), y: parseInt(tParts[1], 10) });
            }
        });
        return rows;
    }

    function timeToSec(tStr) {
        let p = tStr.split(':');
        return p.length < 2 ? 0 : parseInt(p[0], 10)*3600 + parseInt(p[1], 10)*60 + (p[2] ? parseInt(p[2], 10) : 0);
    }

    function calculateMorale(attackerPoints, defenderPoints) {
        if (!attackerPoints || attackerPoints <= 0 || !defenderPoints || defenderPoints <= 0) return 100;
        let morale = (125 * (defenderPoints / attackerPoints)) + 30;
        return Math.round(Math.max(50, Math.min(100, morale)));
    }

    function fetchWorldDataAndRun(callback) {
        if (Date.now() - (window.twWorldTime || 0) < 10 * 60000 && window.twWorldPlayers && window.twWorldPlayerAlly && window.twWorldAllyTags && window.twWorldVillages && window.twWorldPlayerPoints && window.twReservationsMap) {
            updateRatioRangeHint();
            return callback(window.twWorldPlayers, window.twWorldVillages, window.twWorldPlayerPoints, window.twReservationsMap, window.twWorldPlayerAlly, window.twWorldAllyTags);
        }
        let mapBaseUrl = window.location.origin + '/map/';
        let baseGameUrl = 'game.php?' + sitterParam + (game_data.village ? 'village=' + game_data.village + '&' : '');

        $.when(
            $.get(mapBaseUrl + 'player.txt').catch(() => ({responseText: ''})),
            $.get(mapBaseUrl + 'village.txt').catch(() => ({responseText: ''})),
            $.get(mapBaseUrl + 'ally.txt').catch(() => ({responseText: ''})),
            $.get(baseGameUrl + 'screen=ally&mode=reservations').catch(() => ({responseText: ''}))
        ).done(function(playerRes, villageRes, allyRes, resRes) {
            let playersMap = {}, playerAllyMap = {}, playerPointsMap = {};
            (playerRes[0] || '').split('\n').forEach(line => {
                if(!line.trim()) return;
                let parts = line.split(',');
                if(parts.length >= 2) {
                    let pId = String(parts[0]).trim(), pName = parts[1];
                    try { pName = decodeURIComponent(pName.replace(/\+/g, ' ')); } catch(e) { pName = pName.replace(/\+/g, ' '); }
                    playersMap[pId] = pName;
                    playerAllyMap[pId] = parts.length >= 3 ? String(parts[2]).trim() : '0';
                    playerPointsMap[pId] = parts.length >= 5 ? (parseInt(parts[4].trim(), 10) || 0) : 0;
                }
            });

            let allyTagsMap = {};
            (allyRes[0] || '').split('\n').forEach(line => {
                if(!line.trim()) return;
                let parts = line.split(',');
                if(parts.length >= 3) {
                    let aId = String(parts[0]).trim(), aTag = parts[2];
                    try { aTag = decodeURIComponent(aTag.replace(/\+/g, ' ')); } catch(e) { aTag = aTag.replace(/\+/g, ' '); }
                    allyTagsMap[aId] = aTag;
                }
            });

            let villagesMap = {};
            (villageRes[0] || '').split('\n').forEach(line => {
                if(!line.trim()) return;
                let parts = line.split(',');
                if(parts.length >= 6) {
                    let vX = parseInt(parts[2], 10), vY = parseInt(parts[3], 10), ownerId = String(parts[4]).trim(), vName = parts[1];
                    try { vName = decodeURIComponent(vName.replace(/\+/g, ' ')); } catch(e){}
                    villagesMap[vX + '|' + vY] = {
                        id: String(parts[0]).trim(), ownerId: ownerId,
                        allyId: ownerId === '0' ? '0' : (playerAllyMap[ownerId] || '0'),
                        ownerName: ownerId === '0' ? 'Варварка' : (playersMap[ownerId] || game_data.player.name),
                        villageName: vName, points: parseInt(parts[5], 10) || 0
                    };
                }
            });

            let reservationsMap = {};
            $(resRes[0] || '').find('tr[id^="reservation_"]').each(function(){
                let tds = $(this).find('td');
                if(tds.length >= 5) {
                    let coordMatch = tds.eq(0).find('a').first().text().match(coordinateRegex);
                    if(coordMatch) reservationsMap[coordMatch[0]] = true;
                }
            });

            window.twWorldPlayers = playersMap;
            window.twWorldTime = Object.keys(playersMap).length ? Date.now() : 0;
            window.twWorldPlayerAlly = playerAllyMap;
            window.twWorldAllyTags = allyTagsMap;
            window.twWorldVillages = villagesMap;
            window.twWorldPlayerPoints = playerPointsMap;
            window.twReservationsMap = reservationsMap;
            updateRatioRangeHint();
            callback(playersMap, villagesMap, playerPointsMap, reservationsMap, playerAllyMap, allyTagsMap);
        });
    }

    function runCoordTribeCheck(villagesMap, playerAllyMap, allyTagsMap) {
        let srcCoords = [
            ...parseCoordsFromText($('#yardsSource').val(), true),
            ...parseCoordsFromText($('#offsSource').val(), true)
        ];
        let sourceAllyIds = new Set();
        srcCoords.forEach(s => {
            let v = villagesMap[s.coord];
            let allyId = v ? v.allyId : (playerAllyMap[String(game_data.player.id)] || '0');
            if (allyId && allyId !== '0') sourceAllyIds.add(String(allyId));
        });
        if (sourceAllyIds.size === 0) {
            let myAlly = playerAllyMap[String(game_data.player.id)];
            if (myAlly && myAlly !== '0') sourceAllyIds.add(String(myAlly));
        }

        let targets = parseCoordsFromText($('#targetsCoord').val(), true);
        let matchedCoords = new Set();
        let filteredCleanCoords = [];
        let previewChips = [];

        targets.forEach(t => {
            let v = villagesMap[t.coord];
            let allyId = v ? String(v.allyId || '0') : '0';
            if (allyId !== '0' && sourceAllyIds.has(allyId)) {
                matchedCoords.add(t.coord);
                let tag = allyTagsMap[allyId] || ('ID:' + allyId);
                let owner = v ? v.ownerName : '';
                previewChips.push('<span style="display:inline-block;background:#fff176;color:#2c2c2c;border:1px solid #fbc02d;border-radius:3px;padding:1px 4px;margin:1px;font-weight:700;"><span class="own-tribe-coord">'+t.coord+'</span> ['+tag+']'+(owner?' '+owner:'')+'</span>');
            } else {
                filteredCleanCoords.push(t.coord);
            }
        });

        $('#ownTribeCount').text(matchedCoords.size);
        $('#filteredTargetsCount').text(filteredCleanCoords.length);
        $('#filteredTargetsExport').val(filteredCleanCoords.join(' '));

        let preview = $('#coordCheckPreview');
        if (previewChips.length > 0) {
            preview.html(previewChips.join(''));
        } else {
            preview.text('Совпадений с племенем источников нет.');
        }
        saveStateToCache();
        return { matchedCoords, filteredCleanCoords };
    }

    $('#checkCoordsBtn').click(function(){
        $('#coordCheckPreview').text('Проверка координат...');
        fetchWorldDataAndRun(function(playersMap, villagesMap, playerPointsMap, reservationsMap, playerAllyMap, allyTagsMap) {
            runCoordTribeCheck(villagesMap, playerAllyMap, allyTagsMap);
        });
    });

    function getOffsetCorrectedTimestamp(dateStr, timeStr) {
        let [d, m, y] = dateStr.split('.').map(Number), [th, tm, ts] = timeStr.split(':').map(Number);
        return Date.UTC(y < 100 ? y + 2000 : y, m - 1, d, th - (parseFloat($('#timeOffsetInput').val()) || 0), tm || 0, ts || 0);
    }

    $('#calcYardsBtn').click(function(){
        let st=$('#snipeSt'), targets = parseCoordsFromText($('#targetsCoord').val());
        if(!targets.length) return st.html('<span style="color:red;">Введите цели для расчета дворов!</span>');
        if ($('#uniqueTargetsToggle').is(':checked') && window.twSavedRoutes.length) {
            let saved = new Set(window.twSavedRoutes.map(r => r.targetCoord));
            targets = targets.filter(t => !saved.has(t.coord));
        }
        let worldSpeed = parseFloat($('#worldSpeed').val()) || 1.0, yardsAttacksPerTarget = parseInt($('#yardsAttacksPerTarget').val(), 10) || 1;
        let maxYardsAttacksPerSource = parseInt($('#maxYardsAttacksPerSource').val(), 10) || 1;
        let yardsTargetDate = getOffsetCorrectedTimestamp($('#yardsDate').val().trim(), $('#yardsTime').val().trim());
        if(isNaN(yardsTargetDate)) return st.html('<span style="color:red;">Проверьте дату (ДД.ММ.ГГГГ) и время прибытия.</span>');
        let ySpeedMin = (speeds[$('#yardsUnit').val()] || 35) / worldSpeed;
        let isCoordMode = $('#snipeCoordMode').is(':checked'), skipSavedSources = $('#skipAlreadySavedSources').is(':checked');
        let skipOwnTribe = $('#skipOwnTribeTargetsToggle').is(':checked');
        let hideRes = $('#hideReservationsToggle').is(':checked');
        let maxTravelTimeEnabled = $('#maxTravelTimeToggle').is(':checked'), maxTravelMin = (parseFloat($('#maxTravelHours').val()) || 34) * 60;
        let minBdYardsEnabled = $('#minBdYardsToggle').is(':checked'), minBdYardsVal = parseFloat($('#minBdYardsVal').val()) || 50;
        let allowedYardsCoords = parseCoordsFromText($('#yardsSource').val());

        st.html('Загрузка карты и расчет дворов...');
        fetchWorldDataAndRun(function(playersMap, villagesMap, playerPointsMap, reservationsMap, playerAllyMap, allyTagsMap) {
            let { matchedCoords: ownTribeCoords } = runCoordTribeCheck(villagesMap, playerAllyMap, allyTagsMap);
            let myPlayerId = String(game_data.player.id), myPlayerPoints = playerPointsMap[myPlayerId] || 10000;
            let unmatchedTargets = [];

            // Начальную деревню захватить нельзя, поэтому у игрока с одной деревней это она и есть.
            let skipStart = $('#skipStartVillages').is(':checked');
            let startList = new Set(parseCoordsFromText($('#startVillages').val()).map(t => t.coord));
            let villageCount = {};
            Object.values(villagesMap).forEach(v => { if (v.ownerId !== '0') villageCount[v.ownerId] = (villageCount[v.ownerId] || 0) + 1; });

            targets = targets.filter(t => {
                if (skipStart) {
                    let sv = villagesMap[t.coord];
                    let only = sv && sv.ownerId !== '0' && villageCount[sv.ownerId] === 1;
                    if (only || startList.has(t.coord)) { unmatchedTargets.push(t.coord + ' — начальная деревня, дворами не захватить' + (sv ? ' (' + sv.ownerName + ')' : '')); return false; }
                }
                t.isOwnTribe = ownTribeCoords.has(t.coord);
                if (hideRes && reservationsMap[t.coord]) { unmatchedTargets.push(t.coord + ' — забронирована'); return false; }
                if (skipOwnTribe && t.isOwnTribe) { unmatchedTargets.push(t.coord + ' — своё племя'); return false; }
                let vInf = villagesMap[t.coord];
                t.name = vInf ? vInf.villageName : '';
                t.ownerName = vInf ? vInf.ownerName : game_data.player.name;
                t.isBarbarian = vInf ? (vInf.ownerId === '0') : false;
                t.defenderPoints = (vInf && vInf.ownerId !== '0') ? (playerPointsMap[vInf.ownerId] || 0) : 0;
                return true;
            });

            function processYardsList(allFetchedSources) {
                let yTemplate = {}, cfg = $('#worldArchersToggle').is(':checked') ? unitsConfigWithArchers : unitsConfigWithoutArchers;
                cfg.forEach(u => { yTemplate[u.key] = parseInt($('#yU_'+u.key).val(), 10) || 0; });
                let baseList = isCoordMode ? allowedYardsCoords : allFetchedSources;
                let savedSources = new Set(skipSavedSources ? window.twSavedRoutes.map(r => r.coord) : []);
                let validSources = baseList.map(item => {
                    let vData = villagesMap[item.coord], foundSrc = allFetchedSources.find(s => s.coord === item.coord), ownerId = vData ? vData.ownerId : myPlayerId;
                    return { id:vData?vData.id:'', name:vData?vData.villageName:(item.name||'Деревня'), ownerName:vData?vData.ownerName:game_data.player.name, ownerPoints:playerPointsMap[ownerId]||myPlayerPoints, x:item.x, y:item.y, coord:item.coord, units:foundSrc?foundSrc.units:{} };
                }).filter(v => {
                    if (skipSavedSources && savedSources.has(v.coord)) return false;
                    if (!isCoordMode) { for (let u in yTemplate) if ((v.units[u] || 0) < yTemplate[u]) return false; }
                    return true;
                });

                let yardPool = validSources.map(y => ({ source:y, nick:(y.ownerName||game_data.player.name).trim().toLowerCase().replace(/\s+/g,' '), used:0, maxAllowed:maxYardsAttacksPerSource }));
                let ownerUsage = {};
                let finalRoutes = [], yardAllocSummary = [], plannedTargets = new Set(), nowTime = Date.now();
                let useNoNight = $('#noNightSend').is(':checked'), nStartSec = timeToSec($('#nightStart').val()), nEndSec = timeToSec($('#nightEnd').val());
                let isNightTime = sd => { if (!useNoNight) return false; sd = new Date(sd.getTime() + (parseFloat($('#timeOffsetInput').val()) || 0)*3600000); let s = sd.getUTCHours()*3600+sd.getUTCMinutes()*60+sd.getUTCSeconds(); return nStartSec<nEndSec ? (s>=nStartSec&&s<=nEndSec) : (s>=nStartSec||s<=nEndSec); };

                // Каждый двор получает самую близкую цель; сначала по одному двору на все цели.
                let why = f => [f.ratio && 'по очкам ' + f.ratio, f.far && 'далеко (лимит ' + (maxTravelMin / 60) + ' ч) ' + f.far, f.late && 'поздно отправлять ' + f.late, f.night && 'ночь ' + f.night].filter(Boolean).join(', ');
                let skippedSaved = baseList.filter(i => savedSources.has(i.coord)).length;
                let jobs = [];
                targets.forEach(target => {
                    if (minBdYardsEnabled) {
                        let bd = calculateMorale(myPlayerPoints, target.defenderPoints || 5000);
                        if (bd < minBdYardsVal) { unmatchedTargets.push(target.coord + ' — низкий БД (' + bd + '%)'); return; }
                    }
                    let job = { target, got: 0, fail: {}, cands: [] };
                    yardPool.forEach(y => {
                        if (!canAttackByRatio(y.source.ownerPoints, target.defenderPoints, target.isBarbarian)) { job.fail.ratio = (job.fail.ratio || 0) + 1; return; }
                        let dist = Math.hypot(y.source.x - target.x, y.source.y - target.y);
                        if (maxTravelTimeEnabled && dist * ySpeedMin > maxTravelMin) { job.fail.far = (job.fail.far || 0) + 1; return; }
                        let sendDate = new Date(yardsTargetDate - Math.round(dist * ySpeedMin * 60) * 1000);
                        if (sendDate.getTime() < nowTime) { job.fail.late = (job.fail.late || 0) + 1; return; }
                        if (isNightTime(sendDate)) { job.fail.night = (job.fail.night || 0) + 1; return; }
                        job.cands.push({ y, job, dist, sendDate });
                    });
                    job.cands.sort((a, b) => a.dist - b.dist);
                    jobs.push(job);
                });
                let picks = [];
                let has = (y, job) => picks.some(p => p.y === y && p.job.target.coord === job.target.coord);
                let take = c => { picks.push(c); c.y.used++; };
                // если все подходящие дворы заняты, переносим один из них и ищем той цели замену
                let fill = (job, seen) => {
                    for (let c of job.cands) {
                        if (seen.has(c.y) || has(c.y, job)) continue;
                        seen.add(c.y);
                        if (c.y.used < c.y.maxAllowed) { take(c); return true; }
                        for (let old of picks.filter(p => p.y === c.y)) {
                            if (fill(old.job, seen)) { picks[picks.indexOf(old)] = c; return true; }
                        }
                    }
                    return false;
                };
                let pairs = jobs.flatMap(j => j.cands).sort((a, b) => a.dist - b.dist);
                for (let round = 1; round <= yardsAttacksPerTarget; round++) {
                    pairs.forEach(c => {
                        if (c.job.got < round && c.y.used < c.y.maxAllowed && !has(c.y, c.job)) { take(c); c.job.got++; }
                    });
                    jobs.forEach(j => { if (j.got < round && fill(j, new Set())) j.got++; });
                }
                picks.forEach(c => {
                    let t = c.job.target;
                    plannedTargets.add(t.coord);
                    yardAllocSummary.push(`[${c.y.source.ownerName}] Двор ➔ Цель ${t.coord}`);
                    finalRoutes.push({ source:c.y.source, targetCoord:t.coord, targetName:t.name, isOwnTribe:t.isOwnTribe, sendDate:c.sendDate, arrTime:yardsTargetDate, type:$('#yardsType').val(), unit:$('#yardsUnit').val() });
                });
                jobs.filter(j => j.got < yardsAttacksPerTarget).forEach(j => {
                    let reason = j.cands.length ? 'подходящие дворы заняты другими целями' : `источников ${yardPool.length}, не подошли: ${why(j.fail) || 'список пуст'}` + (skippedSaved ? `; пропущено сохранённых: ${skippedSaved}` : '');
                    unmatchedTargets.push(`${j.target.coord} — не хватает ${yardsAttacksPerTarget - j.got} из ${yardsAttacksPerTarget}: ${reason}`);
                });

                $('#unplannedExport').val(unmatchedTargets.join('\n')); $('#unplannedCount').text(unmatchedTargets.length);
                $('#yardAllocExport').val(yardAllocSummary.join('\n'));
                let unusedYards = yardPool.filter(y => y.used === 0).map(y => y.source.coord + ' — не использован');
                $('#unplannedYardsExport').val(unusedYards.join('\n')); $('#unplannedYardsCount').text(unusedYards.length);

                finalRoutes.sort((a,b)=>a.sendDate-b.sendDate);
                window.lastCalculatedRoutes = [];
                let offsetHours = parseFloat($('#timeOffsetInput').val()) || 0;
                finalRoutes.forEach(item=>{
                    let v=item.source, sd=item.sendDate, ad=new Date(item.arrTime);
                    let adjSend = new Date(sd.getTime() + offsetHours*3600000), adjArr = new Date(ad.getTime() + offsetHours*3600000);
                    let fmt = d => ('0'+d.getUTCDate()).slice(-2)+'.'+('0'+(d.getUTCMonth()+1)).slice(-2)+'.'+d.getUTCFullYear()+' '+('0'+d.getUTCHours()).slice(-2)+':'+('0'+d.getUTCMinutes()).slice(-2)+':'+('0'+d.getUTCSeconds()).slice(-2);
                    let villageId = v.id || (villagesMap[v.coord] ? villagesMap[v.coord].id : ''), tParts = item.targetCoord.split('|');
                    let placeUrl = window.location.origin + window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1) + 'game.php?' + sitterParam + (villageId ? 'village=' + villageId + '&' : '') + 'screen=place&x=' + tParts[0] + '&y=' + tParts[1];
                    window.lastCalculatedRoutes.push({ uniqueId:'r_'+v.coord.replace('|','_')+'_'+item.targetCoord.replace('|','_')+'_'+item.arrTime+'_'+Math.floor(Math.random()*10000), name:v.name, coord:v.coord, targetCoord:item.targetCoord, targetName:item.targetName||'', sourceOwnerName:v.ownerName||game_data.player.name, isOwnTribe:!!item.isOwnTribe, attackType:item.type, unitKey:item.unit, sendTimestamp:sd.getTime(), sendTimeStr:fmt(adjSend), arrTimeStr:fmt(adjArr), placeUrl });
                });
                renderCalculatedUI(window.lastCalculatedRoutes);
            }
            if(isCoordMode && allowedYardsCoords.length > 0) processYardsList([]);
            else {
                $.get('game.php?' + sitterParam + 'screen=overview_villages&mode=units&page=-1&', function(page){
                    let rows = $(page).find('tr').filter(function(){ return $(this).find('.quickedit-vn').length > 0; });
                    let allFetchedSources = [], archersActive = $('#worldArchersToggle').is(':checked');
                    rows.each(function(){
                        let vn=$(this).find('.quickedit-vn'); if(!vn.length)return;
                        let name=vn.text().replace(/\(\d{3}\|\d{3}\)/g,'').replace(/K\d+/g,'').trim().split('\n')[0].trim()||"Деревня";
                        let vId=(vn.find('a').attr('href').match(/village=(\d+)/)||[])[1], vCoordsMatch=$(this).text().match(/\d{3}\|\d{3}/);
                        if(!vCoordsMatch||!vId)return;
                        let curCoordStr=vCoordsMatch[0], cParts=curCoordStr.split('|'), tds=$(this).find('td');
                        let uData = { spear:parseUnitVal(tds.filter('.unit-item-spear').text()||tds.eq(2).text()), sword:parseUnitVal(tds.filter('.unit-item-sword').text()||tds.eq(3).text()), axe:parseUnitVal(tds.filter('.unit-item-axe').text()||tds.eq(4).text()) };
                        if(archersActive){ uData.archer=parseUnitVal(tds.filter('.unit-item-archer').text()||tds.eq(5).text()); uData.spy=parseUnitVal(tds.filter('.unit-item-spy').text()||tds.eq(6).text()); uData.light=parseUnitVal(tds.filter('.unit-item-light').text()||tds.eq(7).text()); uData.marcher=parseUnitVal(tds.filter('.unit-item-marcher').text()||tds.eq(8).text()); uData.heavy=parseUnitVal(tds.filter('.unit-item-heavy').text()||tds.eq(9).text()); uData.ram=parseUnitVal(tds.filter('.unit-item-ram').text()||tds.eq(10).text()); uData.catapult=parseUnitVal(tds.filter('.unit-item-catapult').text()||tds.eq(11).text()); uData.knight=parseUnitVal(tds.filter('.unit-item-knight').text()||tds.eq(12).text()); uData.snob=parseUnitVal(tds.filter('.unit-item-snob').text()||tds.eq(13).text()); }
                        else { uData.spy=parseUnitVal(tds.filter('.unit-item-spy').text()||tds.eq(5).text()); uData.light=parseUnitVal(tds.filter('.unit-item-light').text()||tds.eq(6).text()); uData.heavy=parseUnitVal(tds.filter('.unit-item-heavy').text()||tds.eq(7).text()); uData.ram=parseUnitVal(tds.filter('.unit-item-ram').text()||tds.eq(8).text()); uData.catapult=parseUnitVal(tds.filter('.unit-item-catapult').text()||tds.eq(9).text()); uData.knight=parseUnitVal(tds.filter('.unit-item-knight').text()||tds.eq(10).text()); uData.snob=parseUnitVal(tds.filter('.unit-item-snob').text()||tds.eq(11).text()); }
                        allFetchedSources.push({ id:vId, name:name, ownerName:(villagesMap[curCoordStr]?villagesMap[curCoordStr].ownerName:game_data.player.name), x:parseInt(cParts[0],10), y:parseInt(cParts[1],10), coord:curCoordStr, units:uData });
                    });
                    processYardsList(allFetchedSources);
                });
            }
        });
    });

    $('#calcOffsBtn').click(function(){
        let st=$('#snipeSt'), withYards=$('#calcWithYardsToggle').is(':checked');
        let targetRows = withYards ? parseYardAllocFromText($('#yardAllocExport').val()) : parseCoordsFromText($('#targetsCoord').val()).map(t => ({ nick:game_data.player.name, targetCoord:t.coord, x:t.x, y:t.y }));
        if(!targetRows.length) return st.html('<span style="color:red;">Нет целей для распределения оффов.</span>');
        if ($('#uniqueTargetsToggle').is(':checked') && window.twSavedRoutes.length) {
            let saved = new Set(window.twSavedRoutes.filter(r => r.unitKey !== 'snob').map(r => r.targetCoord));
            targetRows = targetRows.filter(r => !saved.has(r.targetCoord));
        }
        let worldSpeed = parseFloat($('#worldSpeed').val()) || 1.0, attacksPerTarget = parseInt($('#snipeAttacksPerTarget').val(), 10) || 3;
        let maxAttacksPerSource = parseInt($('#maxAttacksPerSource').val(), 10) || 1;
        let offsTargetDate = getOffsetCorrectedTimestamp($('#offsDate').val().trim(), $('#offsTime').val().trim());
        if(isNaN(offsTargetDate)) return st.html('<span style="color:red;">Проверьте дату (ДД.ММ.ГГГГ) и время прибытия.</span>');
        let oSpeedMin = (speeds[$('#offsUnit').val()] || 30) / worldSpeed;
        let isCoordMode = $('#snipeCoordMode').is(':checked'), skipSavedSources = $('#skipAlreadySavedSources').is(':checked');
        let skipOwnTribe = $('#skipOwnTribeTargetsToggle').is(':checked');
        let hideRes = $('#hideReservationsToggle').is(':checked');
        let maxOffsTravelTimeEnabled = $('#maxOffsTravelTimeToggle').is(':checked'), maxOffsTravelMin = (parseFloat($('#maxOffsTravelHours').val()) || 34) * 60;
        let minBdOffsEnabled = $('#minBdOffsToggle').is(':checked'), minBdOffsVal = parseFloat($('#minBdOffsVal').val()) || 50;
        let allowedOffsCoords = parseCoordsFromText($('#offsSource').val());

        st.html('Загрузка карты и привязка оффов...');
        fetchWorldDataAndRun(function(playersMap, villagesMap, playerPointsMap, reservationsMap, playerAllyMap, allyTagsMap) {
            let { matchedCoords: ownTribeCoords } = runCoordTribeCheck(villagesMap, playerAllyMap, allyTagsMap);
            let myPlayerId = String(game_data.player.id), myPlayerPoints = playerPointsMap[myPlayerId] || 10000, unmatchedTargets = [];

            targetRows = targetRows.filter(row => {
                row.isOwnTribe = ownTribeCoords.has(row.targetCoord);
                if (hideRes && reservationsMap[row.targetCoord]) { unmatchedTargets.push(row.targetCoord + ' — забронирована'); return false; }
                if (skipOwnTribe && row.isOwnTribe) { unmatchedTargets.push(row.targetCoord + ' — своё племя'); return false; }
                let vInf = villagesMap[row.targetCoord];
                row.isBarbarian = vInf ? (vInf.ownerId === '0') : false;
                row.defenderPoints = (vInf && vInf.ownerId !== '0') ? (playerPointsMap[vInf.ownerId] || 0) : 0;
                return true;
            });

            if (minBdOffsEnabled) {
                targetRows = targetRows.filter(row => {
                    let bd = calculateMorale(myPlayerPoints, row.defenderPoints || 5000);
                    if (bd < minBdOffsVal) { unmatchedTargets.push(row.targetCoord + ' — низкий БД (' + bd + '%)'); return false; }
                    return true;
                });
            }

            function processOffsList(allFetchedSources) {
                let oTemplate = {}, cfg = $('#worldArchersToggle').is(':checked') ? unitsConfigWithArchers : unitsConfigWithoutArchers;
                cfg.forEach(u => { oTemplate[u.key] = parseInt($('#oU_'+u.key).val(), 10) || 0; });
                let baseList = isCoordMode ? allowedOffsCoords : allFetchedSources;
                let savedSources = new Set(skipSavedSources ? window.twSavedRoutes.map(r => r.coord) : []);
                let validSources = baseList.map(item => {
                    let vData = villagesMap[item.coord], foundSrc = allFetchedSources.find(s => s.coord === item.coord), ownerId = vData ? vData.ownerId : myPlayerId;
                    return { id:vData?vData.id:'', name:vData?vData.villageName:'Деревня', ownerName:vData?vData.ownerName:game_data.player.name, ownerPoints:playerPointsMap[ownerId]||myPlayerPoints, x:item.x, y:item.y, coord:item.coord, units:foundSrc?foundSrc.units:{} };
                }).filter(v => {
                    if (skipSavedSources && savedSources.has(v.coord)) return false;
                    if (!isCoordMode) { for (let u in oTemplate) if ((v.units[u] || 0) < oTemplate[u]) return false; }
                    return true;
                });

                let offPool = validSources.map(o => ({ source:o, nick:(o.ownerName||game_data.player.name).trim().toLowerCase().replace(/\s+/g,' '), used:0, maxAllowed:maxAttacksPerSource }));
                let ownerUsage = {};
                let finalRoutes = [], plannedTargets = new Set(), nowTime = Date.now();
                let useNoNight = $('#noNightSend').is(':checked'), nStartSec = timeToSec($('#nightStart').val()), nEndSec = timeToSec($('#nightEnd').val());
                let isNightTime = sd => { if (!useNoNight) return false; sd = new Date(sd.getTime() + (parseFloat($('#timeOffsetInput').val()) || 0)*3600000); let s = sd.getUTCHours()*3600+sd.getUTCMinutes()*60+sd.getUTCSeconds(); return nStartSec<nEndSec ? (s>=nStartSec&&s<=nEndSec) : (s>=nStartSec||s<=nEndSec); };

                // Этап А: каждый игрок сначала закрывает СВОИ дворы своим оффом, до числа «На цель».
                // Этап Б: только неизрасходованный после этого офф идёт в резерв на остальные цели.
                // Свой офф на этапе Б у дворов не отбирается. «На цель» считается на КООРДИНАТУ.
                // Без галочки «С дворами» (раскатка, спам) своих и чужих нет: все цели равны.
                let norm = n => (n || game_data.player.name).trim().toLowerCase().replace(/\s+/g, ' ');
                let byTarget = new Map();
                targetRows.forEach(row => {
                    if (!byTarget.has(row.targetCoord)) byTarget.set(row.targetCoord, { row, nicks: new Set(), got: 0, fail: {} });
                    if (withYards) byTarget.get(row.targetCoord).nicks.add(norm(row.nick));
                });
                let jobs = [...byTarget.values()], picks = [], fromReserve = 0;
                jobs.forEach(job => {
                    let row = job.row;
                    job.cands = [];
                    offPool.forEach(o => {
                        if (!canAttackByRatio(o.source.ownerPoints, row.defenderPoints, row.isBarbarian)) { job.fail.ratio = (job.fail.ratio || 0) + 1; return; }
                        let dist = Math.hypot(o.source.x - row.x, o.source.y - row.y);
                        if (maxOffsTravelTimeEnabled && dist * oSpeedMin > maxOffsTravelMin) { job.fail.far = (job.fail.far || 0) + 1; return; }
                        let sendDate = new Date(offsTargetDate - Math.round(dist * oSpeedMin * 60) * 1000);
                        if (sendDate.getTime() < nowTime) { job.fail.late = (job.fail.late || 0) + 1; return; }
                        if (isNightTime(sendDate)) { job.fail.night = (job.fail.night || 0) + 1; return; }
                        job.cands.push({ o, dist, sendDate, job, own: job.nicks.has(o.nick) });
                    });
                });
                // чем меньше целей подходит оффу, тем раньше он берётся из резерва
                let flex = new Map();
                jobs.forEach(j => j.cands.forEach(c => flex.set(c.o, (flex.get(c.o) || 0) + 1)));
                jobs.forEach(j => j.cands.sort((a, b) => (b.own - a.own) || (a.own ? 0 : flex.get(a.o) - flex.get(b.o)) || a.dist - b.dist));
                let has = (o, job) => picks.some(p => p.o === o && p.job === job);
                let free = c => c.o.used < c.o.maxAllowed && !has(c.o, c.job);
                let take = c => { picks.push(c); c.o.used++; };
                // Если все подходящие оффы заняты, один переносится, а той цели ищется замена.
                // ownStage: переставляется только свой офф между своими же дворами; иначе только резерв.
                let fill = (job, seen, ownStage) => {
                    let fits = c => !ownStage || c.own;
                    let direct = job.cands.find(c => fits(c) && !seen.has(c.o) && free(c));
                    if (direct) { take(direct); return true; }
                    for (let c of job.cands) {
                        if (!fits(c) || seen.has(c.o) || has(c.o, job)) continue;
                        seen.add(c.o);
                        for (let old of picks.filter(p => p.o === c.o && p.own === ownStage)) {
                            if (fill(old.job, seen, ownStage)) { picks[picks.indexOf(old)] = c; return true; }
                        }
                    }
                    return false;
                };
                // сначала цели, для которых меньше всего подходящих оффов
                let ordered = jobs.slice().sort((a, b) => a.cands.length - b.cands.length);
                for (let ownStage of [true, false]) {
                    for (let round = 1; round <= attacksPerTarget; round++) {
                        ordered.forEach(j => { if (j.got < round && fill(j, new Set(), ownStage)) j.got++; });
                    }
                }
                picks.forEach(c => {
                    if (!c.own) fromReserve++;
                    let row = c.job.row;
                    finalRoutes.push({ source:c.o.source, targetCoord:row.targetCoord, targetName:'', isOwnTribe:row.isOwnTribe, sendDate:c.sendDate, arrTime:offsTargetDate, type:$('#offsType').val(), unit:$('#offsUnit').val() });
                });
                jobs.filter(j => j.got < attacksPerTarget).forEach(j => {
                    let f = j.fail;
                    let reason = j.cands.length ? 'все подходящие оффы заняты' : `оффов в источниках ${offPool.length}, не подошли: ` + ([f.ratio && 'по очкам ' + f.ratio, f.far && 'далеко (лимит ' + (maxOffsTravelMin / 60) + ' ч) ' + f.far, f.late && 'поздно отправлять ' + f.late, f.night && 'ночь ' + f.night].filter(Boolean).join(', ') || 'список пуст');
                    let fit = offPool.filter(o => canAttackByRatio(o.source.ownerPoints, j.row.defenderPoints, j.row.isBarbarian)).length;
                    unmatchedTargets.push(`${j.row.targetCoord}${j.nicks.size ? ' [' + [...j.nicks].join(', ') + ']' : ''} — собрано ${j.got} из ${attacksPerTarget}: ${reason}. Подходят по очкам: ${fit}`);
                });

                $('#unplannedExport').val(unmatchedTargets.join('\n')); $('#unplannedCount').text(unmatchedTargets.length);
                let reserves = offPool.filter(o => o.used < o.maxAllowed).map(o => o.source.coord);
                $('#reserveOffsExport').val(reserves.join('\n')); $('#reserveCount').text(reserves.length);

                finalRoutes.sort((a,b)=>a.sendDate-b.sendDate);
                window.lastCalculatedRoutes = [];
                let offsetHours = parseFloat($('#timeOffsetInput').val()) || 0;
                finalRoutes.forEach(item=>{
                    let v=item.source, sd=item.sendDate, ad=new Date(item.arrTime);
                    let adjSend = new Date(sd.getTime() + offsetHours*3600000), adjArr = new Date(ad.getTime() + offsetHours*3600000);
                    let fmt = d => ('0'+d.getUTCDate()).slice(-2)+'.'+('0'+(d.getUTCMonth()+1)).slice(-2)+'.'+d.getUTCFullYear()+' '+('0'+d.getUTCHours()).slice(-2)+':'+('0'+d.getUTCMinutes()).slice(-2)+':'+('0'+d.getUTCSeconds()).slice(-2);
                    let villageId = v.id || (villagesMap[v.coord] ? villagesMap[v.coord].id : ''), tParts = item.targetCoord.split('|');
                    let placeUrl = window.location.origin + window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1) + 'game.php?' + sitterParam + (villageId ? 'village=' + villageId + '&' : '') + 'screen=place&x=' + tParts[0] + '&y=' + tParts[1];
                    window.lastCalculatedRoutes.push({ uniqueId:'r_'+v.coord.replace('|','_')+'_'+item.targetCoord.replace('|','_')+'_'+item.arrTime+'_'+Math.floor(Math.random()*10000), name:v.name, coord:v.coord, targetCoord:item.targetCoord, targetName:item.targetName||'', sourceOwnerName:v.ownerName||game_data.player.name, isOwnTribe:!!item.isOwnTribe, attackType:item.type, unitKey:item.unit, sendTimestamp:sd.getTime(), sendTimeStr:fmt(adjSend), arrTimeStr:fmt(adjArr), placeUrl });
                });
                renderCalculatedUI(window.lastCalculatedRoutes);
                let count = test => jobs.filter(test).length;
                let summary = 'целей: ' + jobs.length + ', полностью: ' + count(j => j.got >= attacksPerTarget) + ', частично: ' + count(j => j.got > 0 && j.got < attacksPerTarget) + ', без оффа: ' + count(j => !j.got);
                if (withYards) summary = 'своим оффом: ' + (finalRoutes.length - fromReserve) + ', из резерва: ' + fromReserve + '<br>' + summary;
                st.prepend('<div><b>' + summary + '</b></div>');
            }
            if(isCoordMode && allowedOffsCoords.length > 0) processOffsList([]);
            else {
                $.get('game.php?' + sitterParam + 'screen=overview_villages&mode=units&page=-1&', function(page){
                    let rows = $(page).find('tr').filter(function(){ return $(this).find('.quickedit-vn').length > 0; });
                    let allFetchedSources = [], archersActive = $('#worldArchersToggle').is(':checked');
                    rows.each(function(){
                        let vn=$(this).find('.quickedit-vn'); if(!vn.length)return;
                        let name=vn.text().replace(/\(\d{3}\|\d{3}\)/g,'').replace(/K\d+/g,'').trim().split('\n')[0].trim()||"Деревня";
                        let vId=(vn.find('a').attr('href').match(/village=(\d+)/)||[])[1], vCoordsMatch=$(this).text().match(/\d{3}\|\d{3}/);
                        if(!vCoordsMatch||!vId)return;
                        let curCoordStr=vCoordsMatch[0], cParts=curCoordStr.split('|'), tds=$(this).find('td');
                        let uData = { spear:parseUnitVal(tds.filter('.unit-item-spear').text()||tds.eq(2).text()), sword:parseUnitVal(tds.filter('.unit-item-sword').text()||tds.eq(3).text()), axe:parseUnitVal(tds.filter('.unit-item-axe').text()||tds.eq(4).text()) };
                        if(archersActive){ uData.archer=parseUnitVal(tds.filter('.unit-item-archer').text()||tds.eq(5).text()); uData.spy=parseUnitVal(tds.filter('.unit-item-spy').text()||tds.eq(6).text()); uData.light=parseUnitVal(tds.filter('.unit-item-light').text()||tds.eq(7).text()); uData.marcher=parseUnitVal(tds.filter('.unit-item-marcher').text()||tds.eq(8).text()); uData.heavy=parseUnitVal(tds.filter('.unit-item-heavy').text()||tds.eq(9).text()); uData.ram=parseUnitVal(tds.filter('.unit-item-ram').text()||tds.eq(10).text()); uData.catapult=parseUnitVal(tds.filter('.unit-item-catapult').text()||tds.eq(11).text()); uData.knight=parseUnitVal(tds.filter('.unit-item-knight').text()||tds.eq(12).text()); uData.snob=parseUnitVal(tds.filter('.unit-item-snob').text()||tds.eq(13).text()); }
                        else { uData.spy=parseUnitVal(tds.filter('.unit-item-spy').text()||tds.eq(5).text()); uData.light=parseUnitVal(tds.filter('.unit-item-light').text()||tds.eq(6).text()); uData.heavy=parseUnitVal(tds.filter('.unit-item-heavy').text()||tds.eq(7).text()); uData.ram=parseUnitVal(tds.filter('.unit-item-ram').text()||tds.eq(8).text()); uData.catapult=parseUnitVal(tds.filter('.unit-item-catapult').text()||tds.eq(9).text()); uData.knight=parseUnitVal(tds.filter('.unit-item-knight').text()||tds.eq(10).text()); uData.snob=parseUnitVal(tds.filter('.unit-item-snob').text()||tds.eq(11).text()); }
                        allFetchedSources.push({ id:vId, name:name, ownerName:(villagesMap[curCoordStr]?villagesMap[curCoordStr].ownerName:game_data.player.name), x:parseInt(cParts[0],10), y:parseInt(cParts[1],10), coord:curCoordStr, units:uData });
                    });
                    processOffsList(allFetchedSources);
                });
            }
        });
    });

    function renderCalculatedUI(routesArray) {
        let st=$('#snipeSt'), html='', addedCount=0;
        routesArray.forEach(routeObj=>{
            addedCount++;
            if(addedCount<=150){
                let safeRouteData=JSON.stringify(routeObj).replace(/"/g,'&quot;');
                let rowBg = routeObj.isOwnTribe ? 'background:#fff59d;' : '';
                let tribeBadge = routeObj.isOwnTribe ? ' <span style="background:#f9a825;color:#2c2c2c;padding:0 3px;border-radius:2px;font-size:8px;">СВОЁ ПЛЕМЯ</span>' : '';
                html+='<div style="border-bottom:1px solid #e3d2bd;padding:3px 2px;display:flex;justify-content:space-between;align-items:center;'+rowBg+'"><span style="font-size:9px;"><b>['+routeObj.sourceOwnerName+'] '+routeObj.attackType+' ➔ Цель '+routeObj.targetCoord+'</b>'+tribeBadge+'<br><span style="color:#b22222;">Отпр: '+routeObj.sendTimeStr+' | Прих: '+routeObj.arrTimeStr+'</span></span><div style="display:flex;gap:3px;flex-shrink:0;"><button class="saveOneRoute" data-route="'+safeRouteData+'" style="background:#2e7d32;color:#fff;border:none;padding:2px 4px;cursor:pointer;font-size:8px;font-weight:bold;border-radius:2px;">Сохр.</button><a href="'+routeObj.placeUrl+'" target="_blank" style="background:#8a4500;color:#fff;text-decoration:none;padding:2px 4px;border-radius:2px;font-size:8px;font-weight:bold;display:inline-block;">Перейти</a></div></div>';
            }
        });
        st.html('<b>Найдено маршрутов: '+addedCount+'</b>:<br>'+html);
        saveStateToCache();
    }

    $(document).on('click','.saveOneRoute',function(){
        let routeObj=JSON.parse($(this).attr('data-route').replace(/&quot;/g,'"'));
        if(!window.twSavedRoutes.some(item=>item.coord===routeObj.coord&&item.sendTimestamp===routeObj.sendTimestamp&&item.targetCoord===routeObj.targetCoord)){
            window.twSavedRoutes.push(routeObj); updateExportAndUI(); $(this).css({'background':'#555'}).text('✓').prop('disabled',true);
        }
    });

    updateExportAndUI();
})();
