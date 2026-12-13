/* ==========================================================================
   MiniProposal — js/app.js
   Logika Utama jQuery + Quill.js + Manajemen Tab & Daftar Isi Editable
   + Input Cover Depan & Belakang Real-Time + Auto-Save IndexedDB + Export PDF A4
   ========================================================================== */

$(function () {
  'use strict';

  var Templates = window.MiniProposalTemplates;
  var DB = window.MiniProposalDB;

  // ---------- APPLICATION STATE ----------
  var state = null;
  var quill = null;
  var isHydratingEditor = false;
  var isPreviewMode = false;
  var saveTimer = null;
  var contextTargetTabId = null;
  var FONT_SIZES = ['10pt', '11pt', '12pt', '14pt', '16pt', '18pt', '24pt'];

  // ---------- UTILITIES ----------
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }

  function showToast(message, iconClass) {
    var icon = iconClass || 'fa-circle-check text-emerald-400';
    var $toast = $(
      '<div class="toast-item">' +
        '<i class="fa-solid ' + icon + '"></i>' +
        '<span>' + escapeHtml(message) + '</span>' +
      '</div>'
    );
    $('#toast-container').append($toast);
    setTimeout(function () {
      $toast.fadeOut(250, function () {
        $(this).remove();
      });
    }, 2800);
  }

  function getTabById(tabId) {
    if (!state || !state.tabs) return null;
    for (var i = 0; i < state.tabs.length; i++) {
      if (state.tabs[i].id === tabId) return state.tabs[i];
    }
    return null;
  }

  function getActiveTab() {
    var tab = getTabById(state.activeTabId);
    if (!tab && state.tabs.length > 0) {
      tab = state.tabs[0];
      state.activeTabId = tab.id;
    }
    return tab;
  }

  // ---------- AUTO-SAVE TO INDEXEDDB ----------
  function setSaveStatus(mode, text) {
    var $icon = $('#save-status-icon');
    var $text = $('#save-status-text');
    if (mode === 'saving') {
      $icon.attr('class', 'fa-solid fa-spinner fa-spin');
    } else if (mode === 'error') {
      $icon.attr('class', 'fa-solid fa-triangle-exclamation text-amber-300');
    } else {
      $icon.attr('class', 'fa-solid fa-circle-check text-emerald-300');
    }
    $text.text(text);
  }

  function scheduleSave(immediate) {
    setSaveStatus('saving', 'Menyimpan...');
    if (saveTimer) clearTimeout(saveTimer);
    if (immediate) {
      performSave();
    } else {
      saveTimer = setTimeout(performSave, 450);
    }
  }

  function performSave() {
    if (!state) return;
    DB.save(state).then(function (res) {
      if (res && res.error) {
        setSaveStatus('error', 'Gagal menyimpan penuh');
      } else {
        var timeStr = formatTime(res.updatedAt);
        setSaveStatus('saved', 'Tersimpan di ' + res.engine + (timeStr ? ' • ' + timeStr : ''));
      }
    });
  }

  // ---------- BUILD RULERS ----------
  function buildRulers() {
    var hHtml = '';
    for (var i = 1; i <= 21; i++) {
      hHtml += '<div class="ruler-cm-h">' + i + '</div>';
    }
    $('#ruler-ticks-h').html(hHtml);

    var vHtml = '';
    for (var j = 1; j <= 30; j++) {
      vHtml += '<div class="ruler-cm-v">' + j + '</div>';
    }
    $('#ruler-ticks-v').html(vHtml);
  }

  // ---------- INIT QUILL EDITOR ----------
  function initQuill() {
    var SizeStyle = Quill.import('attributors/style/size');
    SizeStyle.whitelist = FONT_SIZES;
    Quill.register(SizeStyle, true);

    var Font = Quill.import('formats/font');
    Font.whitelist = ['times', 'arial', 'georgia', 'roboto', 'courier'];
    Quill.register(Font, true);

    quill = new Quill('#quill-editor', {
      theme: 'snow',
      placeholder: 'Mulai mengetik isi bab proposal Anda di sini...',
      modules: {
        toolbar: '#quill-toolbar',
        history: {
          delay: 400,
          maxStack: 100,
          userOnly: true
        },
        table: true
      }
    });

    quill.on('text-change', function () {
      if (isHydratingEditor) return;
      var activeTab = getActiveTab();
      if (activeTab && activeTab.type === 'section') {
        activeTab.content = quill.root.innerHTML;
        updateStats();
        scheduleSave(false);
      }
    });
  }

  // ---------- THEME & DISPLAY SETTINGS ----------
  function applyTheme(themeName, shouldSave) {
    var valid = ['blue', 'green', 'orange'];
    var chosen = valid.indexOf(themeName) !== -1 ? themeName : 'blue';
    $('html').attr('data-theme', chosen);
    $('.theme-chip').removeClass('active');
    $('.theme-chip[data-theme-pick="' + chosen + '"]').addClass('active');

    if (state) {
      state.theme = chosen;
      if (shouldSave) scheduleSave(true);
    }
  }

  function applyZoom(zoomPercent, shouldSave) {
    var z = parseInt(zoomPercent, 10) || 100;
    $('#tb-zoom').val(String(z));
    var scale = z / 100;
    $('.paper-zoom-wrap').css('transform', 'scale(' + scale + ')');
    if (state) {
      state.zoom = z;
      if (shouldSave) scheduleSave(false);
    }
  }

  function applyLineSpacing(spacing, shouldSave) {
    var sp = String(spacing || '1.5');
    $('#tb-line-spacing').val(sp);
    $('#quill-editor').attr('data-spacing', sp);
    if (state) {
      state.lineSpacing = sp;
      if (shouldSave) scheduleSave(false);
    }
  }

  // ---------- WORD & TAB STATS ----------
  function updateStats() {
    if (!state) return;
    var tabCount = state.tabs.length;
    var totalWords = 0;
    var $temp = $('<div></div>');
    state.tabs.forEach(function (tab) {
      if (tab.type === 'section' && tab.content) {
        $temp.html(tab.content);
        var txt = ($temp.text() || '').trim();
        if (txt) {
          totalWords += txt.split(/\s+/).length;
        }
      }
    });
    $('#stat-tabs-count').html('<i class="fa-regular fa-file-lines mr-1"></i>' + tabCount + ' Tab');
    $('#stat-word-count').text(totalWords + ' Kata');
  }

  // ---------- RENDER LEFT SIDEBAR TABS ----------
  function getTabIcon(tab) {
    if (tab.type === 'front_cover') return 'fa-solid fa-address-card';
    if (tab.type === 'back_cover') return 'fa-solid fa-flag-checkered';
    if (tab.type === 'toc') return 'fa-solid fa-list-ol';
    if (tab.level === 1) return 'fa-regular fa-file-lines';
    return 'fa-solid fa-file-lines';
  }

  function renderSidebar() {
    var $container = $('#sidebar-tabs-container');
    $container.empty();

    state.tabs.forEach(function (tab) {
      var isActive = !isPreviewMode && tab.id === state.activeTabId;
      var levelClass = tab.level === 1 ? 'level-1' : 'level-0';
      var pageBadge = tab.pageHint
        ? '<span class="sidebar-tab-page-badge" title="Nomor Halaman">' + escapeHtml(tab.pageHint) + '</span>'
        : '';

      var $item = $(
        '<div class="sidebar-tab-item ' + levelClass + (isActive ? ' active' : '') + '" data-tab-id="' + escapeHtml(tab.id) + '" title="Klik untuk membuka • Klik ganda untuk ubah nama">' +
          '<i class="sidebar-tab-icon ' + getTabIcon(tab) + '"></i>' +
          '<span class="sidebar-tab-title">' + escapeHtml(tab.title) + '</span>' +
          pageBadge +
          '<button type="button" class="sidebar-tab-more-btn" data-more-tab="' + escapeHtml(tab.id) + '" title="Opsi Tab">' +
            '<i class="fa-solid fa-ellipsis-vertical text-xs"></i>' +
          '</button>' +
        '</div>'
      );

      $container.append($item);
    });

    updateStats();
  }

  // ---------- SWITCH ACTIVE VIEW / TAB ----------
  function openTab(tabId, skipSave) {
    var tab = getTabById(tabId);
    if (!tab) return;

    isPreviewMode = false;
    $('#btn-toggle-preview').removeClass('active');
    state.activeTabId = tab.id;

    // Hide all stage views
    $('.stage-view').addClass('hidden');
    $('#quill-toolbar').removeClass('toolbar-disabled-overlay');

    if (tab.type === 'front_cover') {
      $('#view-front-cover').removeClass('hidden');
      $('#quill-toolbar').addClass('toolbar-disabled-overlay');
      $('#toolbar-context-chip').html('<i class="fa-solid fa-address-card text-[10px]"></i><span>Cover Depan</span>');
      populateFrontCoverForm();
      renderFrontCover();
    } else if (tab.type === 'back_cover') {
      $('#view-back-cover').removeClass('hidden');
      $('#quill-toolbar').addClass('toolbar-disabled-overlay');
      $('#toolbar-context-chip').html('<i class="fa-solid fa-flag-checkered text-[10px]"></i><span>Cover Belakang</span>');
      populateBackCoverForm();
      renderBackCover();
    } else if (tab.type === 'toc') {
      $('#view-toc-editor').removeClass('hidden');
      $('#quill-toolbar').addClass('toolbar-disabled-overlay');
      $('#toolbar-context-chip').html('<i class="fa-solid fa-list-ol text-[10px]"></i><span>Daftar Isi Editable</span>');
      renderTocEditor(tab);
    } else {
      $('#view-section-editor').removeClass('hidden');
      $('#toolbar-context-chip').html('<i class="fa-solid fa-pen-nib text-[10px]"></i><span>Editor Bab</span>');
      $('#active-section-badge').text(tab.level === 1 ? 'SUB-BAB' : 'BAB');
      $('#active-tab-title-input').val(tab.title);
      $('#active-tab-level-select').val(String(tab.level || 0));
      $('#active-tab-page-input').val(tab.pageHint || '');
      $('#section-paper-footer-label').text(tab.pageHint ? 'Halaman ' + tab.pageHint : tab.title);

      isHydratingEditor = true;
      quill.setContents([]);
      quill.clipboard.dangerouslyPasteHTML(tab.content || '<p><br></p>');
      quill.history.clear();
      isHydratingEditor = false;
    }

    applyZoom(state.zoom, false);
    renderSidebar();
    $('#document-stage').scrollTop(0);

    if (!skipSave) scheduleSave(false);
  }

  // ---------- FRONT COVER RENDER & INPUT BINDINGS ----------
  function buildFrontCoverHtml(fc) {
    var borderClass = fc.borderStyle && fc.borderStyle !== 'none' ? 'border-' + fc.borderStyle : '';
    var titleAccentClass = fc.accentMode === 'theme' ? 'cover-accent-text' : 'text-slate-900';

    var imageHtml = fc.imageDataUrl
      ? '<div class="my-6 flex justify-center">' +
          '<img src="' + fc.imageDataUrl + '" alt="Logo Cover" style="width:' + (fc.imageWidth || 210) + 'px; max-width:100%; height:auto; object-fit:contain;" />' +
        '</div>'
      : '<div class="my-8 text-slate-300 text-xs italic no-print">[Area Gambar / Logo Cover]</div>';

    var membersHtml = '';
    var validMembers = (fc.members || []).filter(function (m) {
      return (m.name && m.name.trim()) || (m.idNumber && m.idNumber.trim());
    });

    if (fc.groupName || validMembers.length > 0) {
      membersHtml += '<div class="w-full max-w-[480px] my-4">';
      membersHtml += '<p class="text-[11pt] uppercase tracking-widest text-slate-600 mb-1.5">Disusun Oleh:</p>';
      if (fc.groupName) {
        membersHtml += '<p class="text-[13pt] font-bold mb-2 ' + titleAccentClass + '">' + escapeHtml(fc.groupName) + '</p>';
      }
      if (validMembers.length > 0) {
        membersHtml += '<table style="width:100%; border-collapse:collapse; margin:0 auto; font-size:11.5pt;">';
        validMembers.forEach(function (m) {
          membersHtml +=
            '<tr>' +
              '<td style="border:none; padding:2px 8px; text-align:left; font-weight:600;">' + escapeHtml(m.name || '') + '</td>' +
              '<td style="border:none; padding:2px 8px; text-align:right; color:#334155;">' + escapeHtml(m.idNumber || '') + '</td>' +
            '</tr>';
        });
        membersHtml += '</table>';
      }
      membersHtml += '</div>';
    }

    return (
      '<div class="cover-frame ' + borderClass + '">' +
        // Top Title Block
        '<div class="w-full space-y-2.5">' +
          (fc.topLabel ? '<div class="text-[15pt] font-bold tracking-[0.14em] uppercase ' + titleAccentClass + '">' + escapeHtml(fc.topLabel) + '</div>' : '') +
          (fc.title ? '<div class="text-[22pt] font-bold italic leading-snug ' + titleAccentClass + '">' + escapeHtml(fc.title) + '</div>' : '') +
          (fc.subtitle ? '<p class="text-[11.5pt] text-slate-700 max-w-[520px] mx-auto pt-2 leading-relaxed">' + escapeHtml(fc.subtitle) + '</p>' : '') +
        '</div>' +

        // Center Image / Logo
        imageHtml +

        // Members Block
        membersHtml +

        // Bottom School / Institution Footer
        '<div class="w-full pt-6 space-y-1 uppercase font-bold tracking-wide">' +
          (fc.department ? '<div class="text-[12pt] text-slate-800">' + escapeHtml(fc.department) + '</div>' : '') +
          (fc.schoolName ? '<div class="text-[13.5pt] ' + titleAccentClass + '">' + escapeHtml(fc.schoolName) + '</div>' : '') +
          (fc.locationYear ? '<div class="text-[12pt] text-slate-800 pt-1">' + escapeHtml(fc.locationYear) + '</div>' : '') +
        '</div>' +
      '</div>'
    );
  }

  function renderFrontCover() {
    var fc = state.frontCover;
    $('#front-cover-paper').html(buildFrontCoverHtml(fc));

    // Update image thumbnail in form
    if (fc.imageDataUrl) {
      $('#fc-image-thumb').html('<img src="' + fc.imageDataUrl + '" alt="Thumb" class="w-full h-full object-contain p-1" />');
    } else {
      $('#fc-image-thumb').html('<i class="fa-regular fa-image text-slate-400 text-xl"></i>');
    }
    $('#fc-image-width-val').text((fc.imageWidth || 210) + 'px');
  }

  function renderMemberInputs($container, membersArray, onUpdate) {
    $container.empty();
    membersArray.forEach(function (member, idx) {
      var $row = $(
        '<div class="flex items-center gap-1.5">' +
          '<input type="text" class="form-input text-xs flex-1 member-name-input" placeholder="Nama Anggota" value="' + escapeHtml(member.name || '') + '" />' +
          '<input type="text" class="form-input text-xs w-[112px] member-id-input" placeholder="NIS / NIM" value="' + escapeHtml(member.idNumber || '') + '" />' +
          '<button type="button" class="w-7 h-7 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 flex items-center justify-center shrink-0 btn-del-member" title="Hapus Anggota">' +
            '<i class="fa-solid fa-trash-can text-[11px]"></i>' +
          '</button>' +
        '</div>'
      );

      $row.find('.member-name-input').on('input', function () {
        membersArray[idx].name = $(this).val();
        onUpdate();
      });

      $row.find('.member-id-input').on('input', function () {
        membersArray[idx].idNumber = $(this).val();
        onUpdate();
      });

      $row.find('.btn-del-member').on('click', function () {
        membersArray.splice(idx, 1);
        renderMemberInputs($container, membersArray, onUpdate);
        onUpdate();
      });

      $container.append($row);
    });
  }

  function populateFrontCoverForm() {
    var fc = state.frontCover;
    $('#fc-top-label').val(fc.topLabel || '');
    $('#fc-title').val(fc.title || '');
    $('#fc-subtitle').val(fc.subtitle || '');
    $('#fc-image-width').val(fc.imageWidth || 210);
    $('#fc-group-name').val(fc.groupName || '');
    $('#fc-department').val(fc.department || '');
    $('#fc-school').val(fc.schoolName || '');
    $('#fc-location-year').val(fc.locationYear || '');
    $('#fc-border-style').val(fc.borderStyle || 'none');
    $('#fc-accent-mode').val(fc.accentMode || 'formal');

    renderMemberInputs($('#fc-members-list'), fc.members, function () {
      renderFrontCover();
      scheduleSave(false);
    });
  }

  // ---------- BACK COVER RENDER & INPUT BINDINGS ----------
  function buildBackCoverHtml(bc, fc) {
    var borderClass = bc.borderStyle && bc.borderStyle !== 'none' ? 'border-' + bc.borderStyle : '';
    var titleAccentClass = fc && fc.accentMode === 'theme' ? 'cover-accent-text' : 'text-slate-900';

    var imgUrl = bc.useFrontLogo ? (fc ? fc.imageDataUrl : '') : bc.imageDataUrl;
    var imageHtml = imgUrl
      ? '<div class="my-5 flex justify-center">' +
          '<img src="' + imgUrl + '" alt="Logo Cover Belakang" style="width:' + (bc.imageWidth || 150) + 'px; max-width:100%; height:auto; object-fit:contain;" />' +
        '</div>'
      : '';

    var activeMembers = bc.syncMembers ? (fc ? fc.members : []) : (bc.members || []);
    var validMembers = (activeMembers || []).filter(function (m) {
      return (m.name && m.name.trim()) || (m.idNumber && m.idNumber.trim());
    });

    var membersHtml = '';
    if (validMembers.length > 0) {
      membersHtml += '<div class="w-full max-w-[440px] my-3">';
      membersHtml += '<p class="text-[10.5pt] uppercase tracking-widest text-slate-500 mb-1.5">Tim Penyusun</p>';
      membersHtml += '<div class="space-y-1 text-[11pt]">';
      validMembers.forEach(function (m) {
        membersHtml +=
          '<div><strong>' + escapeHtml(m.name || '') + '</strong>' +
          (m.idNumber ? ' <span class="text-slate-600">(' + escapeHtml(m.idNumber) + ')</span>' : '') +
          '</div>';
      });
      membersHtml += '</div></div>';
    }

    var contactLines = [];
    if (bc.contactEmail) contactLines.push('<span><i class="fa-regular fa-envelope mr-1"></i>' + escapeHtml(bc.contactEmail) + '</span>');
    if (bc.contactPhone) contactLines.push('<span><i class="fa-solid fa-phone mr-1"></i>' + escapeHtml(bc.contactPhone) + '</span>');
    if (bc.contactWebsite) contactLines.push('<span><i class="fa-solid fa-globe mr-1"></i>' + escapeHtml(bc.contactWebsite) + '</span>');

    var contactHtml = contactLines.length
      ? '<div class="flex flex-wrap justify-center gap-x-5 gap-y-1 text-[10.5pt] text-slate-700 pt-3 border-t border-slate-200 w-full max-w-[520px]">' +
          contactLines.join('') +
        '</div>'
      : '';

    return (
      '<div class="cover-frame ' + borderClass + '">' +
        '<div class="w-full space-y-3 pt-6">' +
          (bc.title ? '<div class="text-[22pt] font-bold tracking-[0.12em] uppercase ' + titleAccentClass + '">' + escapeHtml(bc.title) + '</div>' : '') +
          (bc.subtitle ? '<p class="text-[11.5pt] text-slate-700 max-w-[500px] mx-auto leading-relaxed">' + escapeHtml(bc.subtitle) + '</p>' : '') +
        '</div>' +

        '<div class="flex flex-col items-center w-full">' +
          imageHtml +
          (bc.quote ? '<blockquote class="italic text-[11.5pt] text-slate-600 max-w-[480px] mx-auto my-3 px-4">' + escapeHtml(bc.quote) + '</blockquote>' : '') +
          membersHtml +
          contactHtml +
        '</div>' +

        '<div class="w-full pt-6 space-y-1">' +
          (bc.schoolName ? '<div class="text-[13pt] font-bold uppercase tracking-wide ' + titleAccentClass + '">' + escapeHtml(bc.schoolName) + '</div>' : '') +
          (bc.addressYear ? '<div class="text-[11pt] text-slate-700">' + escapeHtml(bc.addressYear) + '</div>' : '') +
        '</div>' +
      '</div>'
    );
  }

  function renderBackCover() {
    var bc = state.backCover;
    $('#back-cover-paper').html(buildBackCoverHtml(bc, state.frontCover));

    $('#bc-custom-image-controls').toggleClass('opacity-45 pointer-events-none', !!bc.useFrontLogo);
    $('#bc-custom-members-wrap').toggleClass('hidden', !!bc.syncMembers);

    var previewImg = bc.useFrontLogo ? state.frontCover.imageDataUrl : bc.imageDataUrl;
    if (previewImg) {
      $('#bc-image-thumb').html('<img src="' + previewImg + '" alt="Thumb" class="w-full h-full object-contain p-1" />');
    } else {
      $('#bc-image-thumb').html('<i class="fa-regular fa-image text-slate-400"></i>');
    }
    $('#bc-image-width-val').text((bc.imageWidth || 150) + 'px');
  }

  function populateBackCoverForm() {
    var bc = state.backCover;
    $('#bc-title').val(bc.title || '');
    $('#bc-subtitle').val(bc.subtitle || '');
    $('#bc-quote').val(bc.quote || '');
    $('#bc-use-front-logo').prop('checked', !!bc.useFrontLogo);
    $('#bc-image-width').val(bc.imageWidth || 150);
    $('#bc-sync-members').prop('checked', !!bc.syncMembers);
    $('#bc-contact-email').val(bc.contactEmail || '');
    $('#bc-contact-phone').val(bc.contactPhone || '');
    $('#bc-contact-web').val(bc.contactWebsite || '');
    $('#bc-school').val(bc.schoolName || '');
    $('#bc-address-year').val(bc.addressYear || '');
    $('#bc-border-style').val(bc.borderStyle || 'none');

    if (!bc.members) bc.members = [];
    renderMemberInputs($('#bc-members-list'), bc.members, function () {
      renderBackCover();
      scheduleSave(false);
    });
  }

  // ---------- IMAGE UPLOAD HELPER (RESIZE SAFELY FOR INDEXEDDB) ----------
  function readImageFileAsDataUrl(file, maxDimension, callback) {
    if (!file || !file.type.match(/^image\//)) {
      showToast('File harus berupa gambar (PNG, JPG, SVG, WebP).', 'fa-circle-exclamation text-amber-400');
      return;
    }
    var reader = new FileReader();
    reader.onload = function (ev) {
      var dataUrl = ev.target.result;
      // SVG langsung dipakai tanpa canvas rasterize
      if (file.type === 'image/svg+xml') {
        callback(dataUrl);
        return;
      }
      var img = new Image();
      img.onload = function () {
        var w = img.width;
        var h = img.height;
        if (w <= maxDimension && h <= maxDimension) {
          callback(dataUrl);
          return;
        }
        var ratio = Math.min(maxDimension / w, maxDimension / h);
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/png', 0.9));
      };
      img.onerror = function () {
        callback(dataUrl);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  // ---------- EDITABLE DAFTAR ISI (TOC) RENDER & LOGIC ----------
  function renderTocEditor(tocTab) {
    if (!tocTab.tocItems) {
      tocTab.tocItems = Templates.buildTocFromTabs(state.tabs);
    }

    $('#toc-page-heading').val(tocTab.tocHeading || tocTab.title || 'DAFTAR ISI');

    var $rowsWrap = $('#toc-rows-container');
    $rowsWrap.empty();

    if (tocTab.tocItems.length === 0) {
      $rowsWrap.html(
        '<div class="text-center py-12 text-slate-400 text-sm italic">' +
          'Belum ada baris Daftar Isi. Klik "Sinkron dari Panel Kiri" atau "+ Tambah Baris".' +
        '</div>'
      );
      return;
    }

    tocTab.tocItems.forEach(function (item, idx) {
      var levelClass = item.level === 1 ? 'level-1' : 'level-0';
      var $row = $(
        '<div class="toc-row ' + levelClass + '" data-toc-idx="' + idx + '">' +
          '<span class="toc-title-input" contenteditable="true" spellcheck="false" data-placeholder="Judul Bab / Sub-bab">' + escapeHtml(item.title) + '</span>' +
          '<span class="toc-leader"></span>' +
          '<input type="text" class="toc-page-input" value="' + escapeHtml(item.page || '') + '" placeholder="Hal" />' +
          '<div class="toc-row-actions no-print">' +
            '<button type="button" class="toc-mini-btn btn-toc-indent" title="Ubah Tingkat (Bab / Sub-bab)"><i class="fa-solid ' + (item.level === 1 ? 'fa-outdent' : 'fa-indent') + '"></i></button>' +
            '<button type="button" class="toc-mini-btn btn-toc-up" title="Naikkan"><i class="fa-solid fa-arrow-up"></i></button>' +
            '<button type="button" class="toc-mini-btn btn-toc-down" title="Turunkan"><i class="fa-solid fa-arrow-down"></i></button>' +
            (item.tabId && getTabById(item.tabId)
              ? '<button type="button" class="toc-mini-btn btn-toc-jump text-blue-600" title="Buka Tab Terkait"><i class="fa-solid fa-arrow-up-right-from-square"></i></button>'
              : '') +
            '<button type="button" class="toc-mini-btn btn-toc-del text-red-500" title="Hapus Baris"><i class="fa-solid fa-xmark"></i></button>' +
          '</div>' +
        '</div>'
      );

      var $titleEditable = $row.find('.toc-title-input');

      $titleEditable.on('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          $(this).trigger('blur');
        }
      });

      $titleEditable.on('input', function () {
        item.title = $(this).text().replace(/\r?\n/g, ' ');
        scheduleSave(false);
      });

      $row.find('.toc-page-input').on('input', function () {
        item.page = $(this).val();
        // Sinkronkan juga ke pageHint tab jika terhubung
        if (item.tabId) {
          var linkedTab = getTabById(item.tabId);
          if (linkedTab) {
            linkedTab.pageHint = item.page;
            renderSidebar();
          }
        }
        scheduleSave(false);
      });

      $row.find('.btn-toc-indent').on('click', function () {
        item.level = item.level === 1 ? 0 : 1;
        renderTocEditor(tocTab);
        scheduleSave(false);
      });

      $row.find('.btn-toc-up').on('click', function () {
        if (idx <= 0) return;
        var tmp = tocTab.tocItems[idx - 1];
        tocTab.tocItems[idx - 1] = tocTab.tocItems[idx];
        tocTab.tocItems[idx] = tmp;
        renderTocEditor(tocTab);
        scheduleSave(false);
      });

      $row.find('.btn-toc-down').on('click', function () {
        if (idx >= tocTab.tocItems.length - 1) return;
        var tmp = tocTab.tocItems[idx + 1];
        tocTab.tocItems[idx + 1] = tocTab.tocItems[idx];
        tocTab.tocItems[idx] = tmp;
        renderTocEditor(tocTab);
        scheduleSave(false);
      });

      $row.find('.btn-toc-jump').on('click', function () {
        if (item.tabId && getTabById(item.tabId)) {
          openTab(item.tabId);
        }
      });

      $row.find('.btn-toc-del').on('click', function () {
        tocTab.tocItems.splice(idx, 1);
        renderTocEditor(tocTab);
        scheduleSave(false);
      });

      $rowsWrap.append($row);
    });
  }

  function buildStaticTocHtml(tocTab) {
    var items = tocTab.tocItems || Templates.buildTocFromTabs(state.tabs);
    var rowsHtml = '';
    items.forEach(function (item) {
      var cls = item.level === 1 ? 'level-1' : 'level-0';
      rowsHtml +=
        '<div class="toc-row ' + cls + '">' +
          '<span class="toc-title-static">' + escapeHtml(item.title) + '</span>' +
          '<span class="toc-leader"></span>' +
          '<span class="font-semibold">' + escapeHtml(item.page || '') + '</span>' +
        '</div>';
    });

    return (
      '<div class="text-center font-bold text-xl uppercase tracking-wide mb-8">' +
        escapeHtml(tocTab.tocHeading || tocTab.title || 'DAFTAR ISI') +
      '</div>' +
      '<div class="space-y-1.5">' + rowsHtml + '</div>'
    );
  }

  function syncAllTocTabs(showFeedback) {
    var syncedCount = 0;
    state.tabs.forEach(function (t) {
      if (t.type === 'toc') {
        t.tocItems = Templates.buildTocFromTabs(state.tabs);
        syncedCount++;
      }
    });
    var active = getActiveTab();
    if (active && active.type === 'toc') {
      renderTocEditor(active);
    }
    scheduleSave(true);
    if (showFeedback) {
      showToast(
        syncedCount > 0
          ? 'Halaman Daftar Isi disinkronkan dengan panel kiri!'
          : 'Belum ada tab Daftar Isi. Klik tombol "Daftar Isi" untuk membuatnya.'
      );
    }
  }

  // ---------- COMPILE ALL PAGES FOR FULL PREVIEW & PRINT PDF ----------
  function compileAllPagesHtml(isForPrint) {
    var pageClass = isForPrint ? 'print-page' : 'a4-paper';
    var spacingStyle = 'line-height:' + (state.lineSpacing || '1.5') + ';';
    var htmlParts = [];

    state.tabs.forEach(function (tab) {
      if (tab.type === 'front_cover') {
        htmlParts.push(
          '<div class="' + pageClass + ' cover-paper">' +
            buildFrontCoverHtml(state.frontCover) +
          '</div>'
        );
      } else if (tab.type === 'back_cover') {
        htmlParts.push(
          '<div class="' + pageClass + ' cover-paper">' +
            buildBackCoverHtml(state.backCover, state.frontCover) +
          '</div>'
        );
      } else if (tab.type === 'toc') {
        htmlParts.push(
          '<div class="' + pageClass + ' toc-paper">' +
            buildStaticTocHtml(tab) +
            (tab.pageHint ? '<div class="paper-page-footer">' + escapeHtml(tab.pageHint) + '</div>' : '') +
          '</div>'
        );
      } else {
        htmlParts.push(
          '<div class="' + pageClass + ' preview-content" style="' + spacingStyle + '">' +
            (tab.content || '') +
            (tab.pageHint ? '<div class="paper-page-footer">' + escapeHtml(tab.pageHint) + '</div>' : '') +
          '</div>'
        );
      }
    });

    return htmlParts.join('');
  }

  function enterFullPreview() {
    isPreviewMode = true;
    $('#btn-toggle-preview').addClass('active');
    $('.stage-view').addClass('hidden');
    $('#view-full-preview').removeClass('hidden');
    $('#quill-toolbar').addClass('toolbar-disabled-overlay');
    $('#toolbar-context-chip').html('<i class="fa-solid fa-eye text-[10px]"></i><span>Pratinjau Semua</span>');
    $('#full-preview-pages').html(compileAllPagesHtml(false));
    renderSidebar();
    $('#document-stage').scrollTop(0);
  }

  function triggerPrintPdf() {
    $('#print-root').html(compileAllPagesHtml(true));
    setTimeout(function () {
      window.print();
    }, 100);
  }

  // ---------- TAB CRUD OPERATIONS ----------
  function openAddTabModal(defaultType, insertAfterTabId) {
    $('#form-add-tab').data('insertAfterId', insertAfterTabId || null);
    $('#new-tab-type').val(defaultType || 'section-0');
    if (defaultType === 'toc') {
      $('#new-tab-title').val('DAFTAR ISI');
      $('#new-tab-page').val('ii');
    } else {
      $('#new-tab-title').val('');
      $('#new-tab-page').val('');
    }
    $('#modal-add-tab').removeClass('hidden');
    setTimeout(function () {
      $('#new-tab-title').trigger('focus').select();
    }, 50);
  }

  function addNewTab(typeChoice, title, pageHint, autoAddToToc, insertAfterId) {
    var cleanTitle = (title || '').trim();
    if (!cleanTitle) return;

    var newTab;
    if (typeChoice === 'toc') {
      newTab = {
        id: Templates.generateId('tab_toc'),
        type: 'toc',
        title: cleanTitle,
        level: 0,
        pageHint: pageHint || 'ii',
        tocHeading: cleanTitle.toUpperCase(),
        tocItems: Templates.buildTocFromTabs(state.tabs)
      };
    } else {
      var level = typeChoice === 'section-1' ? 1 : 0;
      var headingTag = level === 1 ? '<h2>' + escapeHtml(cleanTitle) + '</h2>' : '<h1>' + escapeHtml(cleanTitle) + '</h1>';
      newTab = {
        id: Templates.generateId('tab'),
        type: 'section',
        title: cleanTitle,
        level: level,
        pageHint: pageHint || '',
        content: headingTag + '<p>Tuliskan isi pembahasan untuk bagian ' + escapeHtml(cleanTitle) + ' di sini...</p>'
      };
    }

    // Tentukan posisi penyisipan (default sebelum Cover Belakang)
    var insertIdx = state.tabs.length;
    if (insertAfterId) {
      for (var i = 0; i < state.tabs.length; i++) {
        if (state.tabs[i].id === insertAfterId) {
          insertIdx = i + 1;
          break;
        }
      }
    } else {
      for (var j = 0; j < state.tabs.length; j++) {
        if (state.tabs[j].type === 'back_cover') {
          insertIdx = j;
          break;
        }
      }
    }

    state.tabs.splice(insertIdx, 0, newTab);

    // Otomatis tambahkan ke tab Daftar Isi yang sudah ada jika dicentang
    if (autoAddToToc && newTab.type !== 'toc') {
      state.tabs.forEach(function (t) {
        if (t.type === 'toc') {
          if (!t.tocItems) t.tocItems = [];
          t.tocItems.push({
            id: Templates.generateId('toc'),
            tabId: newTab.id,
            title: newTab.title,
            page: newTab.pageHint || '',
            level: newTab.level || 0
          });
        }
      });
    }

    openTab(newTab.id, true);
    scheduleSave(true);
    showToast('Tab "' + cleanTitle + '" berhasil ditambahkan!');
  }

  function renameTab(tabId, newTitle) {
    var tab = getTabById(tabId);
    var clean = (newTitle || '').trim();
    if (!tab || !clean) return;
    tab.title = clean;

    // Sinkronkan nama baru pada item Daftar Isi yang terhubung
    state.tabs.forEach(function (t) {
      if (t.type === 'toc' && t.tocItems) {
        t.tocItems.forEach(function (item) {
          if (item.tabId === tabId) item.title = clean;
        });
      }
    });

    if (state.activeTabId === tabId) {
      if (tab.type === 'section') $('#active-tab-title-input').val(clean);
      if (tab.type === 'toc') {
        tab.tocHeading = clean;
        $('#toc-page-heading').val(clean);
      }
    }

    renderSidebar();
    scheduleSave(true);
    showToast('Nama tab diubah menjadi "' + clean + '".');
  }

  function moveTab(tabId, direction) {
    var idx = -1;
    for (var i = 0; i < state.tabs.length; i++) {
      if (state.tabs[i].id === tabId) {
        idx = i;
        break;
      }
    }
    var targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= state.tabs.length) return;
    var temp = state.tabs[targetIdx];
    state.tabs[targetIdx] = state.tabs[idx];
    state.tabs[idx] = temp;
    renderSidebar();
    scheduleSave(true);
  }

  function duplicateTab(tabId) {
    var tab = getTabById(tabId);
    if (!tab) return;
    if (tab.type === 'front_cover' || tab.type === 'back_cover') {
      showToast('Cover Depan & Belakang hanya perlu 1 halaman.', 'fa-circle-info text-sky-400');
      return;
    }
    var copy = JSON.parse(JSON.stringify(tab));
    copy.id = Templates.generateId('tab');
    copy.title = tab.title + ' (Salinan)';
    var idx = state.tabs.indexOf(tab);
    state.tabs.splice(idx + 1, 0, copy);
    openTab(copy.id, true);
    scheduleSave(true);
    showToast('Tab berhasil diduplikat.');
  }

  function deleteTab(tabId) {
    var tab = getTabById(tabId);
    if (!tab) return;
    if (tab.type === 'front_cover' || tab.type === 'back_cover') {
      showToast('Tab Cover Depan & Cover Belakang tidak dapat dihapus.', 'fa-circle-exclamation text-amber-400');
      return;
    }
    if (state.tabs.length <= 2) {
      showToast('Minimal harus ada 1 tab isi.', 'fa-circle-exclamation text-amber-400');
      return;
    }
    if (!window.confirm('Hapus tab "' + tab.title + '"?')) return;

    var idx = state.tabs.indexOf(tab);
    state.tabs.splice(idx, 1);

    // Hapus referensi di TOC
    state.tabs.forEach(function (t) {
      if (t.type === 'toc' && t.tocItems) {
        t.tocItems = t.tocItems.filter(function (item) {
          return item.tabId !== tabId;
        });
      }
    });

    if (state.activeTabId === tabId) {
      var nextTab = state.tabs[Math.max(0, idx - 1)] || state.tabs[0];
      openTab(nextTab.id, true);
    } else {
      renderSidebar();
    }

    scheduleSave(true);
    showToast('Tab "' + tab.title + '" dihapus.');
  }

  // ---------- JSON BACKUP EXPORT / IMPORT ----------
  function exportBackupJson() {
    var jsonStr = JSON.stringify(state, null, 2);
    var blob = new Blob([jsonStr], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var safeName = (state.docTitle || 'MiniProposal').replace(/[^a-z0-9\-_]+/gi, '_');
    a.href = url;
    a.download = safeName + '_backup.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Backup JSON berhasil diunduh!');
  }

  function importBackupJson(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      try {
        var parsed = JSON.parse(ev.target.result);
        if (!parsed || !Array.isArray(parsed.tabs) || !parsed.frontCover) {
          throw new Error('Struktur JSON tidak sesuai format MiniProposal.');
        }
        state = parsed;
        hydrateAppFromState();
        scheduleSave(true);
        showToast('Backup proposal berhasil dimuat!');
      } catch (err) {
        showToast('Gagal mengimpor file: ' + err.message, 'fa-circle-exclamation text-red-400');
      }
    };
    reader.readAsText(file);
  }

  // ---------- HYDRATE FULL UI FROM STATE ----------
  function hydrateAppFromState() {
    $('#doc-title-input').val(state.docTitle || 'MiniProposal');
    $('#btn-star-doc')
      .toggleClass('starred', !!state.starred)
      .find('i')
      .attr('class', state.starred ? 'fa-solid fa-star text-sm' : 'fa-regular fa-star text-sm');

    applyTheme(state.theme || 'blue', false);
    applyZoom(state.zoom || 100, false);
    applyLineSpacing(state.lineSpacing || '1.5', false);

    var targetId = state.activeTabId && getTabById(state.activeTabId)
      ? state.activeTabId
      : state.tabs[0].id;
    openTab(targetId, true);
  }

  // ---------- BIND ALL UI EVENTS ----------
  function bindEvents() {
    // 1. Document title & star
    $('#doc-title-input').on('input', function () {
      state.docTitle = $(this).val();
      document.title = (state.docTitle || 'MiniProposal') + ' — MiniProposal';
      scheduleSave(false);
    });

    $('#btn-star-doc').on('click', function () {
      state.starred = !state.starred;
      $(this)
        .toggleClass('starred', state.starred)
        .find('i')
        .attr('class', state.starred ? 'fa-solid fa-star text-sm' : 'fa-regular fa-star text-sm');
      scheduleSave(true);
      showToast(state.starred ? 'Proposal ditandai favorit.' : 'Tanda favorit dihapus.');
    });

    $('#btn-home-logo').on('click', function () {
      openTab('tab_front_cover');
    });

    // 2. Top Menu Dropdowns
    $('.menu-btn').on('click', function (e) {
      e.stopPropagation();
      var menuId = '#menu-' + $(this).data('menu');
      var isOpen = !$(menuId).hasClass('hidden');
      $('.menu-dropdown').addClass('hidden');
      $('.menu-btn').removeClass('active');
      $('#tab-context-menu').addClass('hidden');
      if (!isOpen) {
        $(menuId).removeClass('hidden');
        $(this).addClass('active');
      }
    });

    $(document).on('click', function () {
      $('.menu-dropdown').addClass('hidden');
      $('.menu-btn').removeClass('active');
      $('#tab-context-menu').addClass('hidden');
    });

    // Dropdown menu actions
    $('.dropdown-action').on('click', function () {
      var action = $(this).data('action');
      $('.menu-dropdown').addClass('hidden');
      $('.menu-btn').removeClass('active');

      switch (action) {
        case 'template-kuliah':
          if (window.confirm('Muat Template Proposal Tugas Kuliah? Perubahan saat ini akan diganti (Anda bisa Ekspor Backup JSON dulu).')) {
            var currentTheme = state.theme;
            state = Templates.createKuliahTemplate();
            state.theme = currentTheme;
            hydrateAppFromState();
            scheduleSave(true);
            showToast('Template Proposal Tugas Kuliah dimuat!');
          }
          break;
        case 'template-sekolah':
          if (window.confirm('Muat Template Proposal Tugas Sekolah? Perubahan saat ini akan diganti.')) {
            var curTheme = state.theme;
            state = Templates.createSekolahTemplate();
            state.theme = curTheme;
            hydrateAppFromState();
            scheduleSave(true);
            showToast('Template Proposal Tugas Sekolah dimuat!');
          }
          break;
        case 'export-json':
          exportBackupJson();
          break;
        case 'import-json':
          $('#input-import-json').val('').trigger('click');
          break;
        case 'preview-all':
          enterFullPreview();
          break;
        case 'print-pdf':
          triggerPrintPdf();
          break;
        case 'undo':
          if (quill) quill.history.undo();
          break;
        case 'redo':
          if (quill) quill.history.redo();
          break;
        case 'open-front-cover':
          openTab('tab_front_cover');
          break;
        case 'open-back-cover':
          openTab('tab_back_cover');
          break;
        case 'open-toc':
          var toc = state.tabs.find(function (t) { return t.type === 'toc'; });
          if (toc) openTab(toc.id);
          else openAddTabModal('toc');
          break;
        case 'toggle-sidebar':
          toggleSidebar();
          break;
        case 'toggle-ruler':
          $('body').toggleClass('ruler-hidden');
          break;
        case 'theme-blue':
          applyTheme('blue', true);
          break;
        case 'theme-green':
          applyTheme('green', true);
          break;
        case 'theme-orange':
          applyTheme('orange', true);
          break;
        case 'add-tab-section':
          openAddTabModal('section-0');
          break;
        case 'add-tab-toc':
          openAddTabModal('toc');
          break;
        case 'insert-image':
          $('#tb-insert-image').trigger('click');
          break;
        case 'insert-table':
          $('#tb-insert-table').trigger('click');
          break;
        case 'insert-date':
          if (getActiveTab().type === 'section') {
            var todayStr = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
            var range = quill.getSelection(true);
            quill.insertText(range.index, todayStr);
          } else {
            showToast('Buka salah satu tab Bab untuk menyisipkan tanggal.', 'fa-circle-info text-sky-400');
          }
          break;
        case 'spacing-115':
          applyLineSpacing('1.15', true);
          break;
        case 'spacing-150':
          applyLineSpacing('1.5', true);
          break;
        case 'spacing-200':
          applyLineSpacing('2', true);
          break;
        case 'clear-format':
          if (getActiveTab().type === 'section') {
            var sel = quill.getSelection();
            if (sel && sel.length > 0) quill.removeFormat(sel.index, sel.length);
          }
          break;
        case 'open-help':
          $('#modal-help').removeClass('hidden');
          break;
        case 'save-now':
          scheduleSave(true);
          showToast('Disimpan ke IndexedDB!');
          break;
      }
    });

    // 3. Theme Switcher Chips
    $('.theme-chip').on('click', function () {
      var picked = $(this).data('theme-pick');
      applyTheme(picked, true);
      var labels = { blue: 'Biru', green: 'Hijau', orange: 'Oranye' };
      showToast('Tema diubah ke warna ' + (labels[picked] || picked) + '!');
    });

    // 4. Preview & Print CTAs
    $('#btn-toggle-preview').on('click', function () {
      if (isPreviewMode) {
        openTab(state.activeTabId, true);
      } else {
        enterFullPreview();
      }
    });
    $('#btn-exit-preview').on('click', function () {
      openTab(state.activeTabId, true);
    });
    $('#btn-print-cta, #tb-print, #btn-print-from-preview').on('click', triggerPrintPdf);

    // 5. Toolbar Extra Controls
    $('#tb-undo').on('click', function () { if (quill) quill.history.undo(); });
    $('#tb-redo').on('click', function () { if (quill) quill.history.redo(); });
    $('#tb-zoom').on('change', function () { applyZoom($(this).val(), true); });
    $('#tb-line-spacing').on('change', function () { applyLineSpacing($(this).val(), true); });

    // Font Size - / + steppers
    function stepFontSize(delta) {
      if (!quill || getActiveTab().type !== 'section') return;
      var fmt = quill.getFormat();
      var currentSize = fmt.size || '12pt';
      var idx = FONT_SIZES.indexOf(currentSize);
      if (idx === -1) idx = 2; // 12pt
      var nextIdx = Math.max(0, Math.min(FONT_SIZES.length - 1, idx + delta));
      quill.format('size', FONT_SIZES[nextIdx]);
    }
    $('#tb-size-dec').on('click', function () { stepFontSize(-1); });
    $('#tb-size-inc').on('click', function () { stepFontSize(1); });

    // Collapse top header
    $('#tb-toggle-header').on('click', function () {
      $('body').toggleClass('header-collapsed');
      var collapsed = $('body').hasClass('header-collapsed');
      $(this).find('i').attr('class', collapsed ? 'fa-solid fa-chevron-down text-xs' : 'fa-solid fa-chevron-up text-xs');
    });

    // Insert Image into Section Editor
    $('#tb-insert-image').on('click', function () {
      if (getActiveTab().type !== 'section') {
        showToast('Buka salah satu tab Bab terlebih dahulu untuk menyisipkan gambar.', 'fa-circle-info text-sky-400');
        return;
      }
      $('#input-editor-image').val('').trigger('click');
    });

    $('#input-editor-image').on('change', function (e) {
      var file = e.target.files[0];
      if (!file) return;
      readImageFileAsDataUrl(file, 900, function (dataUrl) {
        var range = quill.getSelection(true);
        quill.insertEmbed(range.index, 'image', dataUrl);
        quill.setSelection(range.index + 1);
        scheduleSave(true);
        showToast('Gambar berhasil disisipkan ke dokumen!');
      });
    });

    // Insert Table Modal
    $('#tb-insert-table').on('click', function () {
      if (getActiveTab().type !== 'section') {
        showToast('Buka salah satu tab Bab untuk menyisipkan tabel.', 'fa-circle-info text-sky-400');
        return;
      }
      $('#modal-insert-table').removeClass('hidden');
    });

    $('#form-insert-table').on('submit', function (e) {
      e.preventDefault();
      var rows = Math.max(1, Math.min(15, parseInt($('#table-rows-input').val(), 10) || 3));
      var cols = Math.max(1, Math.min(8, parseInt($('#table-cols-input').val(), 10) || 3));
      var tableMod = quill.getModule('table');
      if (tableMod && typeof tableMod.insertTable === 'function') {
        quill.focus();
        tableMod.insertTable(rows, cols);
      } else {
        var tbl = '<table><tbody>';
        for (var r = 0; r < rows; r++) {
          tbl += '<tr>';
          for (var c = 0; c < cols; c++) {
            tbl += '<td>' + (r === 0 ? 'Kolom ' + (c + 1) : '&nbsp;') + '</td>';
          }
          tbl += '</tr>';
        }
        tbl += '</tbody></table><p><br></p>';
        var rng = quill.getSelection(true);
        quill.clipboard.dangerouslyPasteHTML(rng.index, tbl);
      }
      $('#modal-insert-table').addClass('hidden');
      scheduleSave(false);
      showToast('Tabel ' + rows + 'x' + cols + ' disisipkan.');
    });

    // 6. Sidebar Collapse & Actions
    function toggleSidebar() {
      var $sb = $('#left-sidebar');
      $sb.toggleClass('collapsed');
      $('#btn-open-sidebar').toggleClass('hidden', !$sb.hasClass('collapsed'));
    }

    $('#btn-close-sidebar, #btn-open-sidebar').on('click', toggleSidebar);
    $('#btn-add-tab').on('click', function () { openAddTabModal('section-0'); });
    $('#btn-add-toc-tab').on('click', function () { openAddTabModal('toc'); });
    $('#btn-quick-sync-toc').on('click', function () { syncAllTocTabs(true); });
    $('#btn-shortcut-front-cover').on('click', function () { openTab('tab_front_cover'); });
    $('#btn-shortcut-back-cover').on('click', function () { openTab('tab_back_cover'); });

    // Delegate click & dblclick on sidebar tabs
    $('#sidebar-tabs-container')
      .on('click', '.sidebar-tab-item', function (e) {
        if ($(e.target).closest('.sidebar-tab-more-btn').length) return;
        var tabId = $(this).data('tab-id');
        openTab(tabId);
      })
      .on('dblclick', '.sidebar-tab-item', function (e) {
        if ($(e.target).closest('.sidebar-tab-more-btn').length) return;
        var tabId = $(this).data('tab-id');
        var tab = getTabById(tabId);
        if (!tab) return;
        $('#rename-tab-id').val(tab.id);
        $('#rename-tab-input').val(tab.title);
        $('#modal-rename-tab').removeClass('hidden');
        setTimeout(function () { $('#rename-tab-input').trigger('focus').select(); }, 50);
      })
      .on('click', '.sidebar-tab-more-btn', function (e) {
        e.stopPropagation();
        var tabId = $(this).data('more-tab');
        contextTargetTabId = tabId;
        var rect = this.getBoundingClientRect();
        var $menu = $('#tab-context-menu');
        $menu.css({
          top: Math.min(rect.bottom + 4, window.innerHeight - 230) + 'px',
          left: Math.min(rect.left, window.innerWidth - 230) + 'px'
        }).removeClass('hidden');
      });

    // Context menu actions for sidebar tabs
    $('#tab-context-menu').on('click', 'button', function (e) {
      e.stopPropagation();
      var act = $(this).data('tab-action');
      var targetId = contextTargetTabId;
      $('#tab-context-menu').addClass('hidden');
      if (!targetId) return;

      if (act === 'rename') {
        var t = getTabById(targetId);
        if (t) {
          $('#rename-tab-id').val(t.id);
          $('#rename-tab-input').val(t.title);
          $('#modal-rename-tab').removeClass('hidden');
          setTimeout(function () { $('#rename-tab-input').trigger('focus').select(); }, 50);
        }
      } else if (act === 'add-sub') {
        openAddTabModal('section-1', targetId);
      } else if (act === 'move-up') {
        moveTab(targetId, -1);
      } else if (act === 'move-down') {
        moveTab(targetId, 1);
      } else if (act === 'duplicate') {
        duplicateTab(targetId);
      } else if (act === 'delete') {
        deleteTab(targetId);
      }
    });

    // 7. Section Meta Bar Quick Inputs
    $('#active-tab-title-input').on('input', function () {
      var tab = getActiveTab();
      if (!tab || tab.type !== 'section') return;
      tab.title = $(this).val() || 'Tanpa Judul';
      state.tabs.forEach(function (t) {
        if (t.type === 'toc' && t.tocItems) {
          t.tocItems.forEach(function (item) {
            if (item.tabId === tab.id) item.title = tab.title;
          });
        }
      });
      renderSidebar();
      scheduleSave(false);
    });

    $('#active-tab-level-select').on('change', function () {
      var tab = getActiveTab();
      if (!tab || tab.type !== 'section') return;
      tab.level = parseInt($(this).val(), 10) || 0;
      $('#active-section-badge').text(tab.level === 1 ? 'SUB-BAB' : 'BAB');
      renderSidebar();
      scheduleSave(false);
    });

    $('#active-tab-page-input').on('input', function () {
      var tab = getActiveTab();
      if (!tab || tab.type !== 'section') return;
      tab.pageHint = $(this).val();
      $('#section-paper-footer-label').text(tab.pageHint ? 'Halaman ' + tab.pageHint : tab.title);
      state.tabs.forEach(function (t) {
        if (t.type === 'toc' && t.tocItems) {
          t.tocItems.forEach(function (item) {
            if (item.tabId === tab.id) item.page = tab.pageHint;
          });
        }
      });
      renderSidebar();
      scheduleSave(false);
    });

    // 8. Front Cover Inputs (Live Update + Auto-Save)
    $('#fc-top-label').on('input', function () { state.frontCover.topLabel = $(this).val(); renderFrontCover(); scheduleSave(false); });
    $('#fc-title').on('input', function () { state.frontCover.title = $(this).val(); renderFrontCover(); scheduleSave(false); });
    $('#fc-subtitle').on('input', function () { state.frontCover.subtitle = $(this).val(); renderFrontCover(); scheduleSave(false); });
    $('#fc-group-name').on('input', function () { state.frontCover.groupName = $(this).val(); renderFrontCover(); scheduleSave(false); });
    $('#fc-department').on('input', function () { state.frontCover.department = $(this).val(); renderFrontCover(); scheduleSave(false); });
    $('#fc-school').on('input', function () { state.frontCover.schoolName = $(this).val(); renderFrontCover(); scheduleSave(false); });
    $('#fc-location-year').on('input', function () { state.frontCover.locationYear = $(this).val(); renderFrontCover(); scheduleSave(false); });
    $('#fc-border-style').on('change', function () { state.frontCover.borderStyle = $(this).val(); renderFrontCover(); scheduleSave(true); });
    $('#fc-accent-mode').on('change', function () { state.frontCover.accentMode = $(this).val(); renderFrontCover(); scheduleSave(true); });
    $('#fc-image-width').on('input', function () { state.frontCover.imageWidth = parseInt($(this).val(), 10) || 210; renderFrontCover(); scheduleSave(false); });

    $('#fc-image-file').on('change', function (e) {
      var file = e.target.files[0];
      if (!file) return;
      readImageFileAsDataUrl(file, 800, function (dataUrl) {
        state.frontCover.imageDataUrl = dataUrl;
        renderFrontCover();
        scheduleSave(true);
        showToast('Gambar Cover Depan berhasil diunggah & disimpan ke IndexedDB!');
      });
    });

    $('#btn-remove-fc-image').on('click', function () {
      state.frontCover.imageDataUrl = '';
      $('#fc-image-file').val('');
      renderFrontCover();
      scheduleSave(true);
    });

    $('#btn-reset-front-logo').on('click', function () {
      state.frontCover.imageDataUrl = Templates.DEFAULT_LOGO_SVG;
      state.frontCover.imageWidth = 210;
      $('#fc-image-width').val(210);
      renderFrontCover();
      scheduleSave(true);
      showToast('Logo bawaan Cover Depan dikembalikan.');
    });

    $('#btn-add-fc-member').on('click', function () {
      state.frontCover.members.push({ name: '', idNumber: '' });
      renderMemberInputs($('#fc-members-list'), state.frontCover.members, function () {
        renderFrontCover();
        scheduleSave(false);
      });
      renderFrontCover();
      scheduleSave(false);
    });

    // 9. Back Cover Inputs (Live Update + Auto-Save)
    $('#bc-title').on('input', function () { state.backCover.title = $(this).val(); renderBackCover(); scheduleSave(false); });
    $('#bc-subtitle').on('input', function () { state.backCover.subtitle = $(this).val(); renderBackCover(); scheduleSave(false); });
    $('#bc-quote').on('input', function () { state.backCover.quote = $(this).val(); renderBackCover(); scheduleSave(false); });
    $('#bc-use-front-logo').on('change', function () { state.backCover.useFrontLogo = $(this).is(':checked'); renderBackCover(); scheduleSave(true); });
    $('#bc-image-width').on('input', function () { state.backCover.imageWidth = parseInt($(this).val(), 10) || 150; renderBackCover(); scheduleSave(false); });
    $('#bc-sync-members').on('change', function () { state.backCover.syncMembers = $(this).is(':checked'); renderBackCover(); scheduleSave(true); });
    $('#bc-contact-email').on('input', function () { state.backCover.contactEmail = $(this).val(); renderBackCover(); scheduleSave(false); });
    $('#bc-contact-phone').on('input', function () { state.backCover.contactPhone = $(this).val(); renderBackCover(); scheduleSave(false); });
    $('#bc-contact-web').on('input', function () { state.backCover.contactWebsite = $(this).val(); renderBackCover(); scheduleSave(false); });
    $('#bc-school').on('input', function () { state.backCover.schoolName = $(this).val(); renderBackCover(); scheduleSave(false); });
    $('#bc-address-year').on('input', function () { state.backCover.addressYear = $(this).val(); renderBackCover(); scheduleSave(false); });
    $('#bc-border-style').on('change', function () { state.backCover.borderStyle = $(this).val(); renderBackCover(); scheduleSave(true); });

    $('#bc-image-file').on('change', function (e) {
      var file = e.target.files[0];
      if (!file) return;
      readImageFileAsDataUrl(file, 800, function (dataUrl) {
        state.backCover.useFrontLogo = false;
        $('#bc-use-front-logo').prop('checked', false);
        state.backCover.imageDataUrl = dataUrl;
        renderBackCover();
        scheduleSave(true);
        showToast('Gambar Cover Belakang disimpan ke IndexedDB!');
      });
    });

    $('#btn-remove-bc-image').on('click', function () {
      state.backCover.useFrontLogo = false;
      $('#bc-use-front-logo').prop('checked', false);
      state.backCover.imageDataUrl = '';
      $('#bc-image-file').val('');
      renderBackCover();
      scheduleSave(true);
    });

    $('#btn-add-bc-member').on('click', function () {
      if (!state.backCover.members) state.backCover.members = [];
      state.backCover.members.push({ name: '', idNumber: '' });
      renderMemberInputs($('#bc-members-list'), state.backCover.members, function () {
        renderBackCover();
        scheduleSave(false);
      });
      renderBackCover();
      scheduleSave(false);
    });

    // 10. TOC Editable Controls
    $('#toc-page-heading').on('input', function () {
      var tab = getActiveTab();
      if (!tab || tab.type !== 'toc') return;
      tab.tocHeading = $(this).val();
      tab.title = tab.tocHeading || 'DAFTAR ISI';
      renderSidebar();
      scheduleSave(false);
    });

    $('#btn-toc-sync-from-tabs').on('click', function () {
      var tab = getActiveTab();
      if (!tab || tab.type !== 'toc') return;
      tab.tocItems = Templates.buildTocFromTabs(state.tabs);
      renderTocEditor(tab);
      scheduleSave(true);
      showToast('Daftar Isi disinkronkan dari seluruh tab di panel kiri!');
    });

    function addManualTocRow() {
      var tab = getActiveTab();
      if (!tab || tab.type !== 'toc') return;
      if (!tab.tocItems) tab.tocItems = [];
      tab.tocItems.push({
        id: Templates.generateId('toc'),
        tabId: null,
        title: 'Bagian Baru',
        page: String(tab.tocItems.length + 1),
        level: 0
      });
      renderTocEditor(tab);
      scheduleSave(false);
      var $lastEditable = $('#toc-rows-container .toc-title-input').last();
      if ($lastEditable.length) {
        $lastEditable.trigger('focus');
        var range = document.createRange();
        range.selectNodeContents($lastEditable[0]);
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }

    $('#btn-toc-add-row, #btn-toc-add-row-inline').on('click', addManualTocRow);

    // 11. Modals
    $('.modal-close-btn').on('click', function () {
      $(this).closest('.app-modal-backdrop').addClass('hidden');
    });

    $('.app-modal-backdrop').on('click', function (e) {
      if (e.target === this) $(this).addClass('hidden');
    });

    $('#form-add-tab').on('submit', function (e) {
      e.preventDefault();
      var typeVal = $('#new-tab-type').val();
      var titleVal = $('#new-tab-title').val();
      var pageVal = $('#new-tab-page').val();
      var autoToc = $('#new-tab-auto-toc').is(':checked');
      var insertAfterId = $(this).data('insertAfterId');
      addNewTab(typeVal, titleVal, pageVal, autoToc, insertAfterId);
      $('#modal-add-tab').addClass('hidden');
    });

    $('#form-rename-tab').on('submit', function (e) {
      e.preventDefault();
      renameTab($('#rename-tab-id').val(), $('#rename-tab-input').val());
      $('#modal-rename-tab').addClass('hidden');
    });

    // JSON Import input
    $('#input-import-json').on('change', function (e) {
      importBackupJson(e.target.files[0]);
    });

    // Keyboard shortcuts (Ctrl+S, Ctrl+P)
    $(document).on('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        scheduleSave(true);
        showToast('Proposal disimpan ke IndexedDB!');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        triggerPrintPdf();
      } else if (e.key === 'Escape') {
        $('.app-modal-backdrop').addClass('hidden');
        $('.menu-dropdown').addClass('hidden');
        $('#tab-context-menu').addClass('hidden');
      }
    });
  }

  // ---------- BOOTSTRAP APPLICATION ----------
  buildRulers();
  initQuill();
  bindEvents();

  if (window.innerWidth <= 900) {
    $('#left-sidebar').addClass('collapsed');
    $('#btn-open-sidebar').removeClass('hidden');
  }

  DB.load().then(function (res) {
    if (res && res.data && Array.isArray(res.data.tabs)) {
      state = res.data;
      hydrateAppFromState();
      var t = formatTime(res.updatedAt);
      setSaveStatus('saved', 'Dimuat dari ' + res.engine + (t ? ' • ' + t : ''));
    } else {
      state = Templates.createKuliahTemplate();
      hydrateAppFromState();
      scheduleSave(true);
    }
  });
});
