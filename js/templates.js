/* ==========================================================================
   MiniProposal — js/templates.js
   Template Bawaan Proposal Tugas Kuliah & Tugas Sekolah + Logo Default SVG
   File ini mudah diedit jika ingin menambah atau menyesuaikan template bawaan.
   ========================================================================== */

(function (global) {
  'use strict';

  // Default inline SVG logo (inspirasi lampu ide + otak kreatif untuk cover proposal)
  var DEFAULT_LOGO_SVG =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="220" height="220">' +
        '<defs>' +
          '<linearGradient id="gYellow" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#facc15"/>' +
            '<stop offset="100%" stop-color="#f59e0b"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<circle cx="110" cy="108" r="88" fill="none" stroke="url(#gYellow)" stroke-width="8" stroke-dasharray="140 24 90 20 120 30" stroke-linecap="round"/>' +
        '<circle cx="110" cy="108" r="70" fill="none" stroke="#334155" stroke-width="5" stroke-dasharray="95 32 70 28" stroke-linecap="round"/>' +
        '<path d="M110 52 C80 52 60 72 60 98 C60 116 71 129 82 140 C86 144 88 149 89 156 L131 156 C132 149 134 144 138 140 C149 129 160 116 160 98 C160 72 140 52 110 52 Z" fill="#fffbeb" stroke="#334155" stroke-width="6" stroke-linejoin="round"/>' +
        '<path d="M110 74 L110 128 M96 86 C86 86 84 100 94 103 C84 108 87 121 98 121 M124 86 C134 86 136 100 126 103 C136 108 133 121 122 121" fill="none" stroke="#f59e0b" stroke-width="6" stroke-linecap="round"/>' +
        '<rect x="91" y="162" width="38" height="10" rx="4" fill="#334155"/>' +
        '<rect x="97" y="176" width="26" height="9" rx="4" fill="#f59e0b"/>' +
      '</svg>'
    );

  function generateId(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  /**
   * Membangun daftar item Daftar Isi (TOC) dari urutan tab dokumen saat ini.
   */
  function buildTocFromTabs(tabs) {
    var items = [];
    var autoPage = 1;
    (tabs || []).forEach(function (tab) {
      if (tab.type === 'front_cover' || tab.type === 'back_cover') return;
      var pageVal = tab.pageHint || '';
      if (!pageVal) {
        if (tab.type === 'toc') pageVal = 'ii';
        else if (/kata pengantar/i.test(tab.title)) pageVal = 'i';
        else pageVal = String(autoPage++);
      }
      items.push({
        id: generateId('toc'),
        tabId: tab.id,
        title: tab.title,
        page: pageVal,
        level: tab.level || 0
      });
    });
    return items;
  }

  /**
   * Template 1: Proposal Tugas Kuliah (Default - Web Design / Proyek Akademik)
   */
  function createKuliahTemplate() {
    var tabs = [
      {
        id: 'tab_front_cover',
        type: 'front_cover',
        title: 'PROPOSAL (Cover Depan)',
        level: 0,
        pageHint: '',
        content: ''
      },
      {
        id: 'tab_kata_pengantar',
        type: 'section',
        title: 'KATA PENGANTAR',
        level: 0,
        pageHint: 'i',
        content:
          '<h1>KATA PENGANTAR</h1>' +
          '<p>Puji syukur kami panjatkan ke hadirat Tuhan Yang Maha Esa karena atas rahmat dan karunia-Nya, kami dapat menyelesaikan penyusunan proposal tugas dengan judul <strong>&ldquo;Perancangan Website MiniProposal&rdquo;</strong> tepat pada waktunya.</p>' +
          '<p>Proposal ini disusun untuk memenuhi salah satu syarat penilaian mata kuliah <em>Web Design &amp; Pemrograman Web</em>. Dalam penyusunan proposal ini, kami berusaha menyajikan konsep perancangan, analisis kebutuhan, serta solusi yang aplikatif dan mudah dipahami.</p>' +
          '<p>Kami menyadari bahwa proposal ini masih memiliki kekurangan. Oleh karena itu, kritik dan saran yang membangun sangat kami harapkan demi penyempurnaan di masa mendatang. Semoga proposal ini dapat memberikan manfaat bagi pembaca.</p>' +
          '<p><br></p>' +
          '<p class="ql-align-right">Jakarta, 2026</p>' +
          '<p class="ql-align-right"><strong>Tim Penyusun</strong></p>'
      },
      {
        id: 'tab_daftar_isi',
        type: 'toc',
        title: 'DAFTAR ISI',
        level: 0,
        pageHint: 'ii',
        tocHeading: 'DAFTAR ISI',
        tocItems: []
      },
      {
        id: 'tab_bab1',
        type: 'section',
        title: 'BAB I PENDAHULUAN',
        level: 0,
        pageHint: '1',
        content:
          '<h1>BAB I<br>PENDAHULUAN</h1>' +
          '<p>Bab ini memaparkan gambaran umum proyek perancangan website yang diajukan, mulai dari latar belakang permasalahan, tujuan yang ingin dicapai, manfaat bagi pengguna, hingga solusi teknologi yang ditawarkan.</p>'
      },
      {
        id: 'tab_bab1_latar',
        type: 'section',
        title: 'Latar Belakang',
        level: 1,
        pageHint: '1',
        content:
          '<h2>1.1 Latar Belakang</h2>' +
          '<p>Di era digital saat ini, pelajar dan mahasiswa sering menghadapi kendala saat menyusun dokumen proposal tugas secara cepat, rapi, dan terstruktur. Pengaturan margin, cover depan, cover belakang, serta daftar isi sering memakan waktu cukup lama.</p>' +
          '<p>Berdasarkan permasalahan tersebut, dibutuhkan sebuah aplikasi berbasis web yang ringan, menyerupai pengolah dokumen modern, serta menyediakan template proposal sekolah dan kuliah siap pakai yang dapat langsung dicetak ke dalam format PDF.</p>'
      },
      {
        id: 'tab_bab1_tujuan',
        type: 'section',
        title: 'Tujuan',
        level: 1,
        pageHint: '2',
        content:
          '<h2>1.2 Tujuan</h2>' +
          '<p>Adapun tujuan dari penyusunan proyek website ini adalah:</p>' +
          '<ol>' +
            '<li>Merancang antarmuka editor proposal berbasis web yang intuitif dan ramah bagi pelajar maupun mahasiswa.</li>' +
            '<li>Menyediakan formulir otomatis untuk pembuatan Cover Depan, Cover Belakang, dan Daftar Isi yang dapat diedit.</li>' +
            '<li>Memanfaatkan penyimpanan lokal <em>IndexedDB</em> agar seluruh data dan gambar proposal tersimpan otomatis tanpa risiko hilang.</li>' +
          '</ol>'
      },
      {
        id: 'tab_bab1_manfaat',
        type: 'section',
        title: 'Manfaat',
        level: 1,
        pageHint: '2',
        content:
          '<h2>1.3 Manfaat</h2>' +
          '<ul>' +
            '<li><strong>Bagi Mahasiswa &amp; Pelajar:</strong> Mempercepat penyusunan proposal tugas dengan format kertas A4 yang rapi.</li>' +
            '<li><strong>Bagi Dosen &amp; Guru:</strong> Memudahkan pemeriksaan dokumen karena struktur bab dan daftar isi tersusun seragam.</li>' +
            '<li><strong>Bagi Pengembang:</strong> Menjadi referensi penerapan HTML, Tailwind CSS, jQuery, Quill.js, dan IndexedDB.</li>' +
          '</ul>'
      },
      {
        id: 'tab_bab1_solusi',
        type: 'section',
        title: 'Solusi yang Ditawarkan',
        level: 1,
        pageHint: '3',
        content:
          '<h2>1.4 Solusi yang Ditawarkan</h2>' +
          '<p>Kami menawarkan aplikasi web <strong>MiniProposal</strong> yang dapat dijalankan langsung melalui browser tanpa instalasi tambahan. Fitur utamanya meliputi navigasi tab dokumen di panel kiri, editor teks kaya fitur, kostumisasi tema warna, dan fitur cetak PDF instan.</p>'
      },
      {
        id: 'tab_bab2',
        type: 'section',
        title: 'BAB II ISI',
        level: 0,
        pageHint: '4',
        content:
          '<h1>BAB II<br>PEMBAHASAN &amp; PERANCANGAN</h1>' +
          '<p>Pada bab ini dijelaskan tahapan perancangan antarmuka, analisis kebutuhan sistem, serta komponen utama yang dibangun dalam aplikasi.</p>'
      },
      {
        id: 'tab_bab2_perancangan',
        type: 'section',
        title: 'Proses Perancangan Desain',
        level: 1,
        pageHint: '4',
        content:
          '<h2>2.1 Proses Perancangan Desain</h2>' +
          '<p>Perancangan tata letak mengadaptasi gaya <em>Google Docs</em> dengan fokus pada kemudahan navigasi. Area kerja dibagi menjadi tiga zona utama: bilah menu &amp; toolbar di bagian atas, panel tab daftar isi di sisi kiri, dan kanvas kertas A4 di tengah layar.</p>' +
          '<p>Pilihan warna tema penuh (Biru, Hijau, Oranye) diterapkan dengan kontras teks tinggi agar tetap nyaman dipandang dalam jangka waktu lama.</p>'
      },
      {
        id: 'tab_bab2_kebutuhan',
        type: 'section',
        title: 'Analisis Kebutuhan',
        level: 1,
        pageHint: '5',
        content:
          '<h2>2.2 Analisis Kebutuhan</h2>' +
          '<p>Kebutuhan fungsional utama sistem meliputi:</p>' +
          '<ul>' +
            '<li>Manajemen tab dokumen (tambah, ubah nama, urutkan, duplikat, dan hapus).</li>' +
            '<li>Editor Cover Depan &amp; Cover Belakang berbasis form input (judul, logo/gambar, anggota, instansi).</li>' +
            '<li>Halaman Daftar Isi yang dapat disinkronkan sekaligus diedit langsung oleh pengguna.</li>' +
            '<li>Penyimpanan otomatis ke <strong>IndexedDB</strong> serta ekspor/impor file backup JSON.</li>' +
          '</ul>'
      },
      {
        id: 'tab_bab3',
        type: 'section',
        title: 'BAB III PENUTUP',
        level: 0,
        pageHint: '6',
        content:
          '<h1>BAB III<br>PENUTUP</h1>' +
          '<h2>3.1 Kesimpulan</h2>' +
          '<p>Dengan adanya website <strong>MiniProposal</strong>, proses penyusunan proposal tugas sekolah maupun kuliah menjadi jauh lebih efisien, terstruktur, dan siap dicetak dalam format A4.</p>' +
          '<h2>3.2 Saran</h2>' +
          '<p>Untuk pengembangan selanjutnya, aplikasi dapat diperluas dengan fitur kolaborasi multi-pengguna serta ekspor langsung ke format <code>.docx</code>.</p>'
      },
      {
        id: 'tab_back_cover',
        type: 'back_cover',
        title: 'COVER BELAKANG',
        level: 0,
        pageHint: '',
        content: ''
      }
    ];

    // Isi daftar isi awal
    var tocTab = tabs.find(function (t) { return t.id === 'tab_daftar_isi'; });
    if (tocTab) {
      tocTab.tocItems = buildTocFromTabs(tabs);
    }

    return {
      docTitle: 'Proposal Web Design 2026',
      starred: false,
      theme: 'blue',
      zoom: 100,
      lineSpacing: '1.5',
      activeTabId: 'tab_front_cover',
      frontCover: {
        topLabel: 'PROPOSAL',
        title: 'WEB DESIGN',
        subtitle: 'Diajukan untuk Memenuhi Tugas Mata Kuliah Perancangan Antarmuka & Pemrograman Web',
        imageDataUrl: DEFAULT_LOGO_SVG,
        imageWidth: 210,
        groupName: 'Kelompok 1 — SyntaxError',
        members: [
          { name: 'Ahmad Pratama', idNumber: '202401001' },
          { name: 'Siti Rahmawati', idNumber: '202401002' },
          { name: 'Budi Santoso', idNumber: '202401003' }
        ],
        department: 'PROGRAM STUDI TEKNIK INFORMATIKA',
        schoolName: 'UNIVERSITAS NUSANTARA TEKNOLOGI',
        locationYear: 'JAKARTA • 2026',
        borderStyle: 'double',
        accentMode: 'formal'
      },
      backCover: {
        title: 'TERIMA KASIH',
        subtitle: 'Proposal ini disusun dengan penuh dedikasi sebagai bagian dari tugas akademik. Kritik dan saran yang membangun sangat kami apresiasi.',
        quote: '"Desain bukan hanya bagaimana terlihat, melainkan bagaimana ia bekerja membantu penggunanya."',
        imageDataUrl: DEFAULT_LOGO_SVG,
        imageWidth: 150,
        useFrontLogo: true,
        syncMembers: true,
        members: [
          { name: 'Ahmad Pratama', idNumber: '202401001' },
          { name: 'Siti Rahmawati', idNumber: '202401002' },
          { name: 'Budi Santoso', idNumber: '202401003' }
        ],
        contactEmail: 'syntaxerror.team@kampus.ac.id',
        contactPhone: '0812-3456-7890',
        contactWebsite: 'github.com/syntaxerror-web',
        schoolName: 'UNIVERSITAS NUSANTARA TEKNOLOGI',
        addressYear: 'Fakultas Ilmu Komputer • Jakarta, 2026',
        borderStyle: 'double'
      },
      tabs: tabs
    };
  }

  /**
   * Template 2: Proposal Tugas Sekolah (Kegiatan OSIS / Karya Ilmiah / Praktik Siswa)
   */
  function createSekolahTemplate() {
    var tabs = [
      {
        id: 'tab_front_cover',
        type: 'front_cover',
        title: 'PROPOSAL (Cover Depan)',
        level: 0,
        pageHint: '',
        content: ''
      },
      {
        id: 'tab_kata_pengantar',
        type: 'section',
        title: 'KATA PENGANTAR',
        level: 0,
        pageHint: 'i',
        content:
          '<h1>KATA PENGANTAR</h1>' +
          '<p>Puji syukur kami ucapkan kepada Tuhan Yang Maha Esa atas limpahan rahmat-Nya sehingga kami dapat menyelesaikan proposal tugas sekolah ini dengan baik.</p>' +
          '<p>Proposal ini disusun untuk memberikan gambaran rencana pelaksanaan kegiatan <strong>Pameran Karya Kreatif &amp; Teknologi Siswa</strong> di lingkungan sekolah. Kami mengucapkan terima kasih kepada Bapak/Ibu Guru Pembimbing serta seluruh teman yang telah membantu.</p>' +
          '<p><br></p>' +
          '<p class="ql-align-right">Hormat kami,</p>' +
          '<p class="ql-align-right"><strong>Panitia Pelaksana Siswa</strong></p>'
      },
      {
        id: 'tab_daftar_isi',
        type: 'toc',
        title: 'DAFTAR ISI',
        level: 0,
        pageHint: 'ii',
        tocHeading: 'DAFTAR ISI',
        tocItems: []
      },
      {
        id: 'tab_bab1',
        type: 'section',
        title: 'BAB I PENDAHULUAN',
        level: 0,
        pageHint: '1',
        content:
          '<h1>BAB I<br>PENDAHULUAN</h1>' +
          '<h2>1.1 Latar Belakang</h2>' +
          '<p>Kreativitas siswa dalam bidang seni, sains, dan teknologi perlu diberikan ruang apresiasi agar mampu berkembang secara optimal. Melalui kegiatan pameran karya siswa, diharapkan muncul semangat kolaborasi serta rasa percaya diri untuk berkarya.</p>' +
          '<h2>1.2 Tujuan Kegiatan</h2>' +
          '<ol>' +
            '<li>Menyalurkan bakat dan minat siswa di bidang kreatif serta teknologi tepat guna.</li>' +
            '<li>Melatih kemampuan kerja sama, kepemimpinan, dan manajemen acara siswa.</li>' +
            '<li>Mempererat silaturahmi antar kelas, guru, dan orang tua siswa.</li>' +
          '</ol>'
      },
      {
        id: 'tab_bab2',
        type: 'section',
        title: 'BAB II RENCANA KEGIATAN',
        level: 0,
        pageHint: '2',
        content:
          '<h1>BAB II<br>RENCANA PELAKSANAAN</h1>' +
          '<h2>2.1 Waktu dan Tempat</h2>' +
          '<ul>' +
            '<li><strong>Hari / Tanggal:</strong> Sabtu, 18 April 2026</li>' +
            '<li><strong>Waktu:</strong> 08.00 – 15.00 WIB</li>' +
            '<li><strong>Tempat:</strong> Aula Utama &amp; Lapangan Sekolah</li>' +
          '</ul>' +
          '<h2>2.2 Sasaran Peserta</h2>' +
          '<p>Seluruh siswa kelas X, XI, dan XII beserta guru pembimbing.</p>'
      },
      {
        id: 'tab_bab2_anggaran',
        type: 'section',
        title: 'Estimasi Anggaran Biaya',
        level: 1,
        pageHint: '3',
        content:
          '<h2>2.3 Estimasi Anggaran Biaya</h2>' +
          '<p>Rincian kebutuhan dana pelaksanaan kegiatan adalah sebagai berikut:</p>' +
          '<ul>' +
            '<li>Perlengkapan Pameran &amp; Dekorasi: Rp 750.000</li>' +
            '<li>Konsumsi Panitia &amp; Juri: Rp 500.000</li>' +
            '<li>Sertifikat &amp; Hadiah Karya Terbaik: Rp 600.000</li>' +
            '<li>Dokumentasi &amp; Cetak Banner: Rp 350.000</li>' +
            '<li><strong>Total Estimasi: Rp 2.200.000</strong></li>' +
          '</ul>'
      },
      {
        id: 'tab_bab3',
        type: 'section',
        title: 'BAB III PENUTUP',
        level: 0,
        pageHint: '4',
        content:
          '<h1>BAB III<br>PENUTUP</h1>' +
          '<p>Demikian proposal kegiatan ini kami susun sebagai bahan pertimbangan dan permohonan dukungan dari pihak sekolah. Atas perhatian, bimbingan, dan izin yang diberikan, kami ucapkan terima kasih.</p>'
      },
      {
        id: 'tab_back_cover',
        type: 'back_cover',
        title: 'COVER BELAKANG',
        level: 0,
        pageHint: '',
        content: ''
      }
    ];

    var tocTab = tabs.find(function (t) { return t.id === 'tab_daftar_isi'; });
    if (tocTab) {
      tocTab.tocItems = buildTocFromTabs(tabs);
    }

    return {
      docTitle: 'Proposal Kegiatan Siswa 2026',
      starred: false,
      theme: 'green',
      zoom: 100,
      lineSpacing: '1.5',
      activeTabId: 'tab_front_cover',
      frontCover: {
        topLabel: 'PROPOSAL KEGIATAN SEKOLAH',
        title: 'PAMERAN KARYA KREATIF & TEKNOLOGI SISWA',
        subtitle: 'Diajukan sebagai Tugas Kelompok & Rencana Kegiatan Sekolah Tahun Ajaran 2025/2026',
        imageDataUrl: DEFAULT_LOGO_SVG,
        imageWidth: 195,
        groupName: 'Kelompok 2 — Kelas XI IPA / RPL',
        members: [
          { name: 'Nadia Putri Lestari', idNumber: 'NIS 102401' },
          { name: 'Rizky Maulana', idNumber: 'NIS 102402' },
          { name: 'Fajar Hidayat', idNumber: 'NIS 102403' }
        ],
        department: 'OSIS / KELAS XI RPL 1',
        schoolName: 'SMK NEGERI 1 NUSANTARA',
        locationYear: 'BANDUNG • 2026',
        borderStyle: 'single',
        accentMode: 'formal'
      },
      backCover: {
        title: 'TERIMA KASIH',
        subtitle: 'Mari bersama mendukung kreativitas dan inovasi pelajar untuk masa depan yang lebih baik.',
        quote: '"Karya besar selalu berawal dari langkah kecil yang dikerjakan bersama."',
        imageDataUrl: DEFAULT_LOGO_SVG,
        imageWidth: 140,
        useFrontLogo: true,
        syncMembers: true,
        members: [
          { name: 'Nadia Putri Lestari', idNumber: 'NIS 102401' },
          { name: 'Rizky Maulana', idNumber: 'NIS 102402' },
          { name: 'Fajar Hidayat', idNumber: 'NIS 102403' }
        ],
        contactEmail: 'osis@smkn1nusantara.sch.id',
        contactPhone: '0813-9876-5432',
        contactWebsite: 'instagram.com/karyasiswa_smkn1',
        schoolName: 'SMK NEGERI 1 NUSANTARA',
        addressYear: 'Jl. Pendidikan No. 10 • Bandung, 2026',
        borderStyle: 'single'
      },
      tabs: tabs
    };
  }

  global.MiniProposalTemplates = {
    DEFAULT_LOGO_SVG: DEFAULT_LOGO_SVG,
    generateId: generateId,
    buildTocFromTabs: buildTocFromTabs,
    createKuliahTemplate: createKuliahTemplate,
    createSekolahTemplate: createSekolahTemplate
  };
})(window);
