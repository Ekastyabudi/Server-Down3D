/* =========================================================================
   30 REALISTIC IT TROUBLESHOOTING CASES + TECHNICAL ARTICLES + 3D BLUEPRINTS
   Includes real-world IT reference articles ("Artikel Teknis") & physical
   connector assembly blueprints for Levels 1-10 (Dasar, Menengah, Lanjut).
   ========================================================================= */
window.SD = window.SD || {};

window.SD.Cases = (() => {
  const TIER = ['Dasar', 'Menengah', 'Lanjut'];
  const tierOf = l => (l <= 3 ? 0 : l <= 7 ? 1 : 2);

  const CMD = {
    'Tes ping': [/^ping \S+/, 'ping 192.168.1.1'],
    'net stop spooler': [/^net stop spooler$/, 'net stop spooler'],
    'net start spooler': [/^net start spooler$/, 'net start spooler'],
    'w32tm /resync': [/^w32tm \/resync$/, 'w32tm /resync'],
    'Lihat net use': [/^net use$/, 'net use'],
    'Status MySQL': [/^(sudo )?systemctl status (mysql|mariadb)$/, 'systemctl status mysql'],
    'Start MySQL': [/^(sudo )?systemctl (re)?start (mysql|mariadb)$/, 'sudo systemctl start mysql'],
    'Cek ruang disk': [/^df( -h)?$/, 'df -h'],
    'Cek status ufw': [/^(sudo )?ufw status( verbose)?$/, 'sudo ufw status'],
    'Izinkan SSH': [/^(sudo )?ufw allow (22(\/tcp)?|ssh|openssh)$/, 'sudo ufw allow 22/tcp'],
    'Tes ping IP': [/^ping 8\.8\.8\.8/, 'ping 8.8.8.8'],
    'Ping keluar': [/^ping 8\.8\.8\.8/, 'ping 8.8.8.8'],
    'ipconfig /renew': [/^ipconfig \/renew$/, 'ipconfig /renew'],
    'ipconfig /flushdns': [/^ipconfig \/flushdns$/, 'ipconfig /flushdns'],
    'Ubah DNS': [/^ncpa\.cpl$/, 'ncpa.cpl'],
    'Hapus aplikasi': [/^appwiz\.cpl$/, 'appwiz.cpl'],
    'Cek IP terpakai': [/^arp -a$/, 'arp -a'],
    'Hitung blok /26': [/^64$/, '64'],
    'Hitung host': [/^30$/, '30'],
    'Cek log Nginx': [/^(sudo )?(tail|cat|less)( -\w+( \d+)?)* \/var\/log\/nginx\/error\.log$/, 'tail /var/log/nginx/error.log'],
    'Start PHP-FPM': [/^(sudo )?systemctl (re)?start php[\d.]*-fpm$/, 'sudo systemctl start php-fpm'],
    'Cek GPU AI': [/^nvidia-smi$/, 'nvidia-smi'],
    'Flush ARP': [/^(sudo )?ip -s -s neigh flush all$|^arp -d \*$/, 'arp -d *'],
    'Restart Audio': [/^net stop audiosrv$|^net start audiosrv$|^mmsys\.cpl$/, 'mmsys.cpl']
  };

  const DATA = [
    /* ===================== TIER 0: DASAR (LEVEL 1-3) ===================== */
    [
      {
        keluhan: 'Internet saya mati total!',
        temuan: 'Ikon jaringan bersilang merah, kedua LED indikator pada port RJ45 belakang PC padam.',
        opsi: ['Periksa port RJ45 lalu pasang konektor kabel LAN hingga klip mengunci', 'Instal ulang sistem operasi', 'Ganti alamat server DNS'],
        why: 'Kedua LED port LAN padam berarti tidak ada sinyal elektrik pada Layer 1 (Physical Layer).',
        artikel: 'Konektor RJ45 (8P8C) memiliki 8 pin tembaga berlapis emas dan klip pengunci bening di bagian atas. Saat terhubung normal ke switch, LED Link (hijau) menyala stabil dan LED Activity (oranye) berkedip mengikuti lalu lintas paket.',
        bench: {
          station: 'pc_rear',
          parts: [
            { id: 'lan_cable', kind: 'rj45', label: 'Kabel UTP Cat6 (RJ45)' },
            { id: 'hdmi_extra', kind: 'hdmi', label: 'Kabel HDMI Display' },
            { id: 'usb_extra', kind: 'usb', label: 'Kabel USB 3.0' }
          ],
          steps: [
            { type: 'click', target: 'sock_lan', title: 'Inspeksi Port LAN RJ45', hint: 'Klik Port LAN RJ45 di panel I/O belakang PC untuk memastikan pin bersih.' },
            { type: 'plug', part: 'lan_cable', socket: 'lan', title: 'Pasang Konektor RJ45 ke Port LAN', hint: 'Seret Kabel UTP Cat6 (RJ45) lalu tancapkan ke Port LAN hingga LED hijau menyala.' },
            { type: 'cmd', cmdKey: 'Tes ping', title: 'Verifikasi Koneksi (ping)', hint: 'Ketik perintah ping 192.168.1.1 di Terminal CLI.' }
          ]
        }
      },
      {
        keluhan: 'Layar monitor gelap walau PC menyala.',
        temuan: 'Kipas CPU berputar normal, lampu indikator monitor berkedip oranye (standby).',
        opsi: ['Pasang kabel video HDMI ke port trapesium HDMI lalu pilih sumber input', 'Ganti drive SSD PC', 'Restart router Wi-Fi kantor'],
        why: 'Indikator oranye berarti monitor hidup namun tidak menerima sinyal TMDS video dari kabel display.',
        artikel: 'Konektor HDMI Type-A berbentuk trapesium dengan dua sudut bawah miring 45 derajat agar tidak terbalik saat dipasang, membawa sinyal video digital tanpa kompresi dan audio melalui 19 pin kontak.',
        bench: {
          station: 'monitor_rear',
          parts: [
            { id: 'hdmi_cable', kind: 'hdmi', label: 'Kabel Video HDMI Type-A' },
            { id: 'lan_extra', kind: 'rj45', label: 'Kabel LAN RJ45' },
            { id: 'audio_extra', kind: 'audio', label: 'Jack Audio 3.5mm' }
          ],
          steps: [
            { type: 'click', target: 'btn_mon_led', title: 'Cek Indikator Standby Monitor', hint: 'Klik tombol CEK LED oranye pada panel belakang monitor.' },
            { type: 'plug', part: 'hdmi_cable', socket: 'hdmi', title: 'Tancapkan Konektor HDMI', hint: 'Seret Kabel HDMI trapesium lalu colokkan ke Port HDMI-1 monitor.' },
            { type: 'click', target: 'btn_mon_input', title: 'Pilih Sumber Input HDMI-1', hint: 'Klik tombol INPUT SRC pada monitor agar layar menangkap sinyal.' }
          ]
        }
      },
      {
        keluhan: 'PC berbunyi beep 3 kali dan gagal masuk BIOS.',
        temuan: 'Motherboard menyala, namun keping RAM DDR4 belum terpasang di slot DIMM.',
        opsi: ['Pasang modul RAM DDR4 ke slot DIMM hingga kedua klip putih mengunci', 'Ganti kabel mouse USB', 'Format flashdisk'],
        why: 'Kode beep berulang saat Power-On Self-Test (POST) menunjukkan kegagalan deteksi memori utama (DRAM).',
        artikel: 'Modul RAM DDR4 memiliki 288 pin emas dengan celah kunci (notch) tidak simetris untuk mencegah pemasangan terbalik. Saat ditekan lurus ke slot DIMM, kedua pengait putih di ujung atas dan bawah otomatis menutup mengunci keping RAM.',
        bench: {
          station: 'pc_open',
          parts: [
            { id: 'ram_stick', kind: 'ram', label: 'RAM DDR4-3200 8GB' },
            { id: 'ssd_extra', kind: 'ssd', label: 'SSD SATA III (Cadangan)' },
            { id: 'usb_extra', kind: 'flashdisk', label: 'Flashdisk Diagnostik' }
          ],
          steps: [
            { type: 'click', target: 'sock_ram', title: 'Buka Pengait Slot DDR4 DIMM', hint: 'Klik Slot DDR4 DIMM pada motherboard untuk memastikan klip putih terbuka.' },
            { type: 'plug', part: 'ram_stick', socket: 'ram', title: 'Pasang Keping RAM ke Slot DIMM', hint: 'Seret RAM DDR4 lalu tancapkan ke Slot DIMM sampai klip putih mengunci.' },
            { type: 'click', target: 'btn_pc_power', title: 'Jalankan Uji POST (Power On)', hint: 'Klik tombol POWER ON pada motherboard untuk memverifikasi PC berhasil boot.' }
          ]
        }
      },
      {
        keluhan: 'Muncul jendela iklan pop-up mencurigakan terus-menerus.',
        temuan: 'Ditemukan adware asing yang aktif mengirim trafik saat kabel LAN masih terpasang.',
        opsi: ['Cabut kabel LAN untuk isolasi, bersihkan malware, lalu copot aplikasi asing', 'Biarkan saja sampai hilang', 'Tambah keping RAM baru'],
        why: 'Isolasi fisik memutus komunikasi Command-and-Control (C2) malware sebelum pembersihan dilakukan.',
        artikel: 'Prosedur standar penanganan insiden malware diawali dengan containment (isolasi jaringan fisik atau menonaktifkan NIC), diikuti eradication (pemindaian antivirus & pencopotan program via appwiz.cpl).',
        bench: {
          station: 'pc_rear',
          virusOnStation: true,
          parts: [
            { id: 'lan_plugged', kind: 'rj45', label: 'Kabel LAN Aktif', installedIn: 'lan' },
            { id: 'ram_extra', kind: 'ram', label: 'Modul RAM Cadangan' }
          ],
          steps: [
            { type: 'unplug', part: 'lan_plugged', socket: 'lan', title: 'Cabut Kabel LAN dari Port RJ45', hint: 'Tarik keluar Kabel LAN dari Port LAN belakang PC untuk memutus koneksi.' },
            { type: 'click', target: 'virus_obj', title: 'Scan & Hapus Adware', hint: 'Klik hologram malware di Scanner Antivirus (samping kanan PC) untuk memindai dan menghapusnya.' },
            { type: 'cmd', cmdKey: 'Hapus aplikasi', title: 'Buka Uninstaller (appwiz.cpl)', hint: 'Ketik appwiz.cpl di Terminal CLI untuk menghapus aplikasi asing.' }
          ]
        }
      },
      {
        keluhan: 'Dokumen kantor tidak bisa dicetak.',
        temuan: 'Status printer di Windows tertulis Offline, lampu daya printer padam dan kabel USB lepas.',
        opsi: ['Nyalakan tombol daya printer lalu pasang konektor USB ke port data', 'Ubah alamat IP komputer', 'Instal ulang Microsoft Office'],
        why: 'Controller USB printer hanya dapat dikenali OS ketika printer mendapat suplai daya dan jalur data D+/D- terhubung.',
        artikel: 'Konektor USB 3.0 Type-A mudah dikenali dari lidah isolator berwarna biru (SuperSpeed) dan dua lubang persegi pengunci di sisi atas cangkang logamnya.',
        bench: {
          station: 'printer_unit',
          parts: [
            { id: 'usb_printer', kind: 'usb', label: 'Kabel Data USB Printer' },
            { id: 'lan_extra', kind: 'rj45', label: 'Kabel LAN RJ45' }
          ],
          steps: [
            { type: 'click', target: 'btn_printer_power', title: 'Tekan Tombol Power Printer', hint: 'Klik tombol POWER merah pada printer untuk menyalakan mesin.' },
            { type: 'plug', part: 'usb_printer', socket: 'usb_p', title: 'Pasang Kabel USB ke Port Printer', hint: 'Seret Kabel Data USB lalu colokkan ke Port USB DATA di tengah printer.' },
            { type: 'click', target: 'btn_printer_test', title: 'Jalankan Cetak Uji (Test Print)', hint: 'Klik tombol TEST PRINT untuk memastikan mekanisme kertas normal.' }
          ]
        }
      },
      {
        keluhan: 'Keyboard USB sama sekali tidak merespons ketikan.',
        temuan: 'Mouse berjalan lancar, lampu Num Lock keyboard padam di Port USB 1.',
        opsi: ['Cabut konektor USB keyboard dari Port 1 lalu pindahkan ke Port USB 2 yang sehat', 'Ganti layar monitor', 'Flash ulang chip BIOS'],
        why: 'Memindahkan perangkat ke root hub/port USB berbeda memisahkan kerusakan soket fisik dari kerusakan periferal.',
        artikel: 'Soket USB yang sering dicabut-pasang dapat mengalami aus pada pegas kontak VBUS (+5V) atau pin data. Menguji di port sebelahnya adalah langkah isolasi perangkat keras tercepat.',
        bench: {
          station: 'pc_rear',
          parts: [
            { id: 'kb_usb', kind: 'usb', label: 'Konektor USB Keyboard', installedIn: 'usb1' },
            { id: 'hdmi_extra', kind: 'hdmi', label: 'Kabel HDMI' }
          ],
          steps: [
            { type: 'unplug', part: 'kb_usb', socket: 'usb1', title: 'Cabut Keyboard dari Port USB 1', hint: 'Tarik Konektor USB Keyboard keluar dari Port USB 1.' },
            { type: 'plug', part: 'kb_usb', socket: 'usb2', title: 'Colokkan ke Port USB 2 (Sehat)', hint: 'Seret Konektor USB Keyboard lalu tancapkan ke Port USB 2 OK.' },
            { type: 'click', target: 'btn_pc_test', title: 'Verifikasi Indikator Num Lock', hint: 'Klik tombol UJI STATUS pada panel PC.' }
          ]
        }
      },
      {
        keluhan: 'Seluruh dokumen berubah menjadi file shortcut (.lnk).',
        temuan: 'Masalah muncul sesaat setelah pengguna mencolokkan flashdisk dari luar kantor.',
        opsi: ['Cabut LAN, pasang flashdisk ke port USB untuk dipindai, lalu bersihkan worm', 'Hapus file shortcut saja', 'Ganti kabel daya PSU'],
        why: 'Worm menyembunyikan file asli dengan atribut Hidden+System; sumber infeksi di PC dan flashdisk harus dibersihkan bersamaan.',
        artikel: 'Worm USB memanfaatkan skrip autorun/LNK untuk menggandakan diri ke drive jaringan maupun media penyimpanan portabel lain, sehingga pemutusan LAN wajib dilakukan lebih dulu.',
        bench: {
          station: 'pc_rear',
          virusOnStation: true,
          parts: [
            { id: 'lan_plugged', kind: 'rj45', label: 'Kabel LAN Kantor', installedIn: 'lan' },
            { id: 'flash_drive', kind: 'flashdisk', label: 'Flashdisk USB 3.0' }
          ],
          steps: [
            { type: 'unplug', part: 'lan_plugged', socket: 'lan', title: 'Cabut Kabel LAN (Cegah Sebaran)', hint: 'Tarik keluar Kabel LAN dari Port LAN belakang PC.' },
            { type: 'plug', part: 'flash_drive', socket: 'usb1', title: 'Pasang Flashdisk ke Port USB', hint: 'Tancapkan Flashdisk merah ke Port USB 1 agar ikut dipindai.' },
            { type: 'click', target: 'virus_obj', title: 'Bersihkan Worm & Pulihkan File', hint: 'Klik hologram worm di Scanner Antivirus (samping kanan PC) untuk membasminya.' }
          ]
        }
      },
      {
        keluhan: 'Speaker aktif menyala, namun tidak ada suara dari PC.',
        temuan: 'Jack audio 3.5mm hijau terlepas dari panel belakang motherboard.',
        opsi: ['Tancapkan konektor TRS 3.5mm hijau ke jack Line-Out hijau PC', 'Ganti keping harddisk', 'Restart switch jaringan'],
        why: 'Standar PC99 memberi kode warna hijau muda untuk port Line-Out stereo analog.',
        artikel: 'Colokan audio 3.5mm TRS (Tip-Ring-Sleeve) memiliki dua cincin isolator hitam yang memisahkan tiga konduktor logam: Tip (kanal kiri), Ring (kanal kanan), dan Sleeve (ground).',
        bench: {
          station: 'pc_rear',
          parts: [
            { id: 'audio_jack', kind: 'audio', label: 'Jack Audio TRS 3.5mm' },
            { id: 'lan_extra', kind: 'rj45', label: 'Kabel LAN RJ45' },
            { id: 'power_extra', kind: 'power', label: 'Kabel Daya IEC' }
          ],
          steps: [
            { type: 'click', target: 'sock_audio', title: 'Periksa Soket Line-Out Hijau', hint: 'Klik port bulat LINE OUT berwarna hijau pada panel I/O PC.' },
            { type: 'plug', part: 'audio_jack', socket: 'audio', title: 'Colokkan Jack Audio TRS 3.5mm', hint: 'Seret Jack Audio TRS hijau lalu tancapkan ke port LINE OUT.' },
            { type: 'click', target: 'btn_pc_test', title: 'Uji Gelombang Suara Stereo', hint: 'Klik tombol UJI STATUS untuk memastikan speaker berbunyi.' }
          ]
        }
      },
      {
        keluhan: 'Antrean dokumen printer macet dan tidak bergerak.',
        temuan: 'Satu job cetak korup menahan seluruh dokumen berikutnya meskipun kabel USB normal.',
        opsi: ['Hentikan lalu jalankan ulang service Print Spooler melalui terminal', 'Beli unit printer baru', 'Ganti kabel UTP router'],
        why: 'Service spoolsv.exe mengelola berkas antrean di folder spool/PRINTERS; merestart layanan menyegarkan antrean macet.',
        artikel: 'Di Windows, perintah "net stop spooler" menghentikan layanan antrean cetak agar berkas macet dilepas dari memori, lalu "net start spooler" mengaktifkannya kembali.',
        bench: {
          station: 'printer_unit',
          parts: [
            { id: 'usb_ok', kind: 'usb', label: 'Kabel USB (Terpasang)', installedIn: 'usb_p' },
            { id: 'lan_extra', kind: 'rj45', label: 'Kabel LAN' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'net stop spooler', title: 'Matikan Layanan Print Spooler', hint: 'Ketik net stop spooler di Terminal CLI.' },
            { type: 'cmd', cmdKey: 'net start spooler', title: 'Nyalakan Ulang Print Spooler', hint: 'Ketik net start spooler di Terminal CLI.' },
            { type: 'click', target: 'btn_printer_test', title: 'Uji Cetak Dokumen Baru', hint: 'Klik tombol TEST PRINT pada printer.' }
          ]
        }
      },
      {
        keluhan: 'PC mati total, tombol power ditekan tidak ada reaksi.',
        temuan: 'Kabel daya AC (IEC C13) tercabut dari soket PSU di bagian bawah casing.',
        opsi: ['Pasang konektor daya IEC C13 ke inlet 3-pin PSU lalu uji status daya', 'Jalankan scan antivirus', 'Ubah konfigurasi DNS'],
        why: 'Tanpa suplai tegangan AC 220-230V ke Power Supply Unit, rail +5VSB motherboard tidak aktif.',
        artikel: 'Standar konektor daya komputer memakai pasangan IEC 60320 C13 (kabel betina berbentuk segi lima rumah) dan inlet C14 (3 pin pipih logam pada PSU: Ground di tengah atas, Live & Neutral di bawah).',
        bench: {
          station: 'pc_rear',
          parts: [
            { id: 'power_cord', kind: 'power', label: 'Kabel Daya AC (IEC C13)' },
            { id: 'hdmi_extra', kind: 'hdmi', label: 'Kabel HDMI' },
            { id: 'audio_extra', kind: 'audio', label: 'Jack Audio 3.5mm' }
          ],
          steps: [
            { type: 'click', target: 'sock_power', title: 'Inspeksi Inlet 3-Pin IEC C14 PSU', hint: 'Klik soket daya AC 230V di kanan bawah belakang PC.' },
            { type: 'plug', part: 'power_cord', socket: 'power', title: 'Tancapkan Kabel Daya IEC C13', hint: 'Seret Kabel Daya AC hitam lalu pasang mantap ke inlet AC 230V.' },
            { type: 'click', target: 'btn_pc_test', title: 'Verifikasi Tegangan Standby PSU', hint: 'Klik tombol UJI STATUS pada panel PC.' }
          ]
        }
      },
      {
        divGroup: 'creative',
        screenFault: 'display',
        keluhan: 'Monitor color-grading studio & audio interface tidak keluar sinyal saat edit video 4K!',
        temuan: 'Kabel HDMI 4K tercabut dari port monitor dan jack 3.5mm audio studio belum terhubung.',
        opsi: ['Pasang kabel HDMI ke monitor lalu hubungkan jack audio 3.5mm dan cek input sumber', 'Ganti kartu LAN RJ45', 'Format ulang partisi video mentah'],
        why: 'Workstation editing membutuhkan sinyal video HDMI digital sekaligus jalur audio analog 3.5mm ke monitor studio.',
        artikel: 'Monitor produksi multimedia memakai koneksi HDMI berbandwidth tinggi untuk kedalaman warna 10-bit, serta jack TRS 3.5mm berlapis emas untuk sinyal audio stereo bebas derau ke speaker studio.',
        bench: {
          station: 'monitor_rear',
          parts: [
            { id: 'hdmi_4k', kind: 'hdmi', label: 'Kabel HDMI 4K Studio' },
            { id: 'lan_extra', kind: 'rj45', label: 'Kabel LAN Cadangan' }
          ],
          steps: [
            { type: 'click', target: 'btn_mon_led', title: 'Periksa Indikator Sinyal Monitor Studio', hint: 'Klik tombol CEK LED di panel belakang monitor.' },
            { type: 'plug', part: 'hdmi_4k', socket: 'hdmi', title: 'Pasang Kabel HDMI 4K Studio', hint: 'Seret Kabel HDMI 4K ke Port HDMI-1 monitor hingga terkunci.' },
            { type: 'click', target: 'btn_mon_input', title: 'Sinkronkan Sumber Input 4K', hint: 'Klik tombol INPUT SRC pada monitor.' }
          ]
        }
      },
      {
        divGroup: 'cyber',
        screenFault: 'sec',
        keluhan: 'Sensor SIEM SOC mendeteksi koneksi mencurigakan keluar dari workstation analis!',
        temuan: 'Trojan dropper aktif mencoba menghubungi server luar; kabel LAN harus segera diisolasi sebelum pemindaian.',
        opsi: ['Cabut kabel LAN untuk isolasi insiden, scan & karantina malware, lalu hapus aplikasinya', 'Matikan monitor saja', 'Tambahkan printer jaringan baru'],
        why: 'Prosedur SOC Incident Response mewajibkan isolasi jaringan fisik terlebih dahulu agar eksfiltrasi data berhenti seketika.',
        artikel: 'Dalam kerangka kerja NIST Incident Response (Containment -> Eradication -> Recovery), pemutusan koneksi jaringan adalah langkah pertama mencegah penyebaran lateral malware di jaringan perusahaan.',
        bench: {
          station: 'pc_rear',
          virusOnStation: true,
          parts: [
            { id: 'lan_soc', kind: 'rj45', label: 'Kabel LAN SOC Terinfeksi', installedIn: 'lan' },
            { id: 'usb_token', kind: 'flashdisk', label: 'Token Audit SOC' }
          ],
          steps: [
            { type: 'unplug', part: 'lan_soc', socket: 'lan', title: 'Isolasi Workstation (Cabut Kabel LAN)', hint: 'Tarik keluar Kabel LAN SOC dari Port LAN RJ45 belakang PC.' },
            { type: 'click', target: 'virus_obj', title: 'Karantina Trojan di Scanner SOC', hint: 'Klik hologram malware di Scanner Antivirus (samping kanan PC).' },
            { type: 'cmd', cmdKey: 'Hapus aplikasi', title: 'Hapus Dropper via appwiz.cpl', hint: 'Ketik appwiz.cpl di Terminal CLI untuk membersihkan program asing.' }
          ]
        }
      },
      {
        divGroup: 'rnd',
        screenFault: 'hw',
        keluhan: 'Node pelatihan model AI mendadak berhenti (Out-of-Memory) dan dataset gagal dibaca!',
        temuan: 'Slot memori DDR4 tambahan masih kosong dan SSD NVMe/SATA dataset belum terpasang di motherboard.',
        opsi: ['Pasang modul RAM DDR4 ke slot DIMM, pasang SSD dataset ke bay SATA, lalu uji POST', 'Ganti kabel audio speaker', 'Bersihkan cache browser saja'],
        why: 'Beban kerja pelatihan AI membutuhkan kapasitas RAM sistem memadai serta media penyimpanan cepat untuk memuat batch dataset.',
        artikel: 'Stabilitas workstation riset AI bergantung pada pemasangan presisi RAM DDR4 hingga klip pengunci tertutup sempurna dan koneksi data SATA/NVMe yang kuat.',
        bench: {
          station: 'pc_open',
          parts: [
            { id: 'ram_ai', kind: 'ram', label: 'RAM DDR4 ECC 32GB' },
            { id: 'ssd_ai', kind: 'ssd', label: 'SSD Dataset AI 2TB' }
          ],
          steps: [
            { type: 'plug', part: 'ram_ai', socket: 'ram', title: 'Pasang RAM 32GB ke Slot DIMM', hint: 'Seret RAM DDR4 ECC 32GB ke Slot DIMM sampai klip putih mengunci.' },
            { type: 'plug', part: 'ssd_ai', socket: 'sata', title: 'Pasang SSD Dataset ke Bay SATA', hint: 'Seret SSD Dataset AI ke Bay SATA 6Gbps pada motherboard.' },
            { type: 'cmd', cmdKey: 'Cek GPU AI', title: 'Verifikasi Node AI (nvidia-smi)', hint: 'Ketik nvidia-smi di Terminal CLI untuk memastikan node GPU/memori siap.' }
          ]
        }
      }
    ],

    /* ===================== TIER 1: MENENGAH (LEVEL 4-7) ===================== */
    [
      {
        keluhan: 'PC ini gagal internetan, muncul IP 169.254.12.8.',
        temuan: 'Kabel patch LAN belum menancap sempurna sehingga gagal meminta IP ke server DHCP.',
        opsi: ['Pasang kabel LAN RJ45 dengan benar lalu minta sewa IP baru (ipconfig /renew)', 'Ganti DNS ke 1.1.1.1 saja', 'Format partisi Windows'],
        why: 'Blok 169.254.0.0/16 adalah alamat APIPA yang diberikan Windows secara mandiri saat DHCP Discover tidak mendapat balasan.',
        artikel: 'Proses DHCP berjalan 4 tahap (DORA: Discover, Offer, Request, Acknowledge). Jika kabel fisik putus, paket broadcast Discover tidak pernah mencapai router sehingga OS jatuh ke alamat APIPA.',
        bench: {
          station: 'pc_rear',
          parts: [
            { id: 'lan_cable', kind: 'rj45', label: 'Kabel Patch Cat6 RJ45' },
            { id: 'usb_extra', kind: 'usb', label: 'Kabel USB' }
          ],
          steps: [
            { type: 'plug', part: 'lan_cable', socket: 'lan', title: 'Pasang Kabel Patch RJ45 ke PC', hint: 'Seret Kabel Patch RJ45 lalu colokkan ke Port LAN PC.' },
            { type: 'cmd', cmdKey: 'ipconfig /renew', title: 'Perbarui Sewa IP DHCP', hint: 'Jalankan ipconfig /renew di Terminal CLI.' },
            { type: 'cmd', cmdKey: 'Tes ping', title: 'Uji Ping ke Gateway Lokal', hint: 'Jalankan ping 192.168.1.1 di Terminal CLI.' }
          ]
        }
      },
      {
        keluhan: 'Semua nama domain situs web gagal dibuka.',
        temuan: 'Perintah ping 8.8.8.8 sukses dengan latensi rendah, tetapi ping google.com gagal.',
        opsi: ['Uji ping IP, perbaiki alamat DNS adapter (ncpa.cpl), lalu flush cache DNS', 'Ganti kabel LAN baru', 'Ganti unit monitor'],
        why: 'Routing paket IP sudah bekerja baik; kegagalan murni terjadi saat menerjemahkan nama domain ke alamat IP (DNS).',
        artikel: 'Perintah "ncpa.cpl" membuka jendela Network Connections secara instan untuk mengubah server DNS IPv4, diikuti "ipconfig /flushdns" guna menghapus entri resolver lama yang gagal.',
        bench: {
          station: 'router_unit',
          parts: [
            { id: 'lan_ok', kind: 'rj45', label: 'Uplink WAN (Aktif)', installedIn: 'wan' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'Tes ping IP', title: 'Pastikan Jalur IP Hidup (ping 8.8.8.8)', hint: 'Ketik ping 8.8.8.8 di Terminal CLI.' },
            { type: 'cmd', cmdKey: 'Ubah DNS', title: 'Buka Konfigurasi Adapter (ncpa.cpl)', hint: 'Ketik ncpa.cpl di Terminal CLI.' },
            { type: 'cmd', cmdKey: 'ipconfig /flushdns', title: 'Bersihkan Resolver Cache DNS', hint: 'Ketik ipconfig /flushdns di Terminal CLI.' }
          ]
        }
      },
      {
        keluhan: 'Muncul peringatan sistem "IP Address Conflict".',
        temuan: 'IP statis diatur manual sama persis dengan alamat IP workstation lain di LAN.',
        opsi: ['Periksa tabel ARP (arp -a), alihkan ke mode DHCP otomatis, lalu tes ping', 'Matikan proteksi Firewall', 'Copot driver kartu suara'],
        why: 'Dua MAC address dengan IP identik mengacaukan tabel ARP switch dan host di satu broadcast domain.',
        artikel: 'Tabel ARP (Address Resolution Protocol) memetakan alamat IPv4 ke alamat fisik MAC 48-bit. Memakai reservasi atau alokasi DHCP terpusat mencegah tabrakan alamat statis antar teknisi.',
        bench: {
          station: 'router_unit',
          parts: [
            { id: 'lan_ok', kind: 'rj45', label: 'Kabel LAN Segmen Kantor', installedIn: 'lan1' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'Cek IP terpakai', title: 'Periksa Tabel ARP (arp -a)', hint: 'Ketik arp -a di Terminal CLI.' },
            { type: 'click', target: 'btn_router_dhcp', title: 'Aktifkan Alokasi DHCP Otomatis', hint: 'Klik tombol DHCP POOL hijau pada unit Router.' },
            { type: 'cmd', cmdKey: 'Tes ping', title: 'Verifikasi Stabilitas Ping', hint: 'Ketik ping 192.168.1.1 di Terminal CLI.' }
          ]
        }
      },
      {
        keluhan: 'Bisa buka folder sharing kantor, tetapi gagal akses internet luar.',
        temuan: 'Kabel WAN router belum terpasang dan parameter Default Gateway klien masih kosong.',
        opsi: ['Pasang kabel WAN ISP, terapkan alamat Default Gateway, lalu uji ping keluar', 'Ubah hostname komputer', 'Bersihkan riwayat browser'],
        why: 'Komunikasi dalam satu subnet berjalan langsung lewat Layer 2, namun trafik ke luar subnet wajib melewati Default Gateway.',
        artikel: 'Port WAN pada router umumnya diberi penanda warna biru untuk membedakannya dari port switch LAN lokal (kuning/oranye) dan menghubungkan jaringan kantor ke modem ISP.',
        bench: {
          station: 'router_unit',
          parts: [
            { id: 'wan_cable', kind: 'rj45', label: 'Kabel Uplink WAN ISP' },
            { id: 'usb_extra', kind: 'usb', label: 'Kabel Konsol USB' }
          ],
          steps: [
            { type: 'plug', part: 'wan_cable', socket: 'wan', title: 'Pasang Kabel Uplink ke Port WAN', hint: 'Seret Kabel Uplink WAN lalu colokkan ke Port WAN ISP biru pada Router.' },
            { type: 'click', target: 'btn_router_gw', title: 'Terapkan Alamat Default Gateway', hint: 'Klik tombol GATEWAY biru pada Router.' },
            { type: 'cmd', cmdKey: 'Ping keluar', title: 'Uji Routing Internet (ping 8.8.8.8)', hint: 'Ketik ping 8.8.8.8 di Terminal CLI.' }
          ]
        }
      },
      {
        keluhan: 'Komputer desain sangat lambat, penyimpanan tersisa 200 MB.',
        temuan: 'Tersedia slot kosong Drive Bay SATA III 6Gbps dan unit SSD 512GB baru di meja.',
        opsi: ['Pasang SSD SATA 512GB ke drive bay hingga konektor L-pin menancap lalu boot PC', 'Ganti switch jaringan', 'Ubah subnet mask PC'],
        why: 'Kapasitas sistem yang habis melumpuhkan pagefile/swap; menambah SSD SATA III memulihkan ruang kerja berkecepatan tinggi.',
        artikel: 'Konektor SSD SATA memiliki dua bilah pin emas berbentuk huruf L: segmen pendek 7-pin untuk jalur data serial 6 Gbps, dan segmen panjang 15-pin untuk suplai daya (3.3V, 5V, 12V).',
        bench: {
          station: 'pc_open',
          parts: [
            { id: 'ssd_new', kind: 'ssd', label: 'SSD SATA III 512GB' },
            { id: 'ram_ok', kind: 'ram', label: 'RAM DDR4 (Terpasang)', installedIn: 'ram' },
            { id: 'audio_extra', kind: 'audio', label: 'Jack Audio 3.5mm' }
          ],
          steps: [
            { type: 'click', target: 'sock_sata', title: 'Siapkan Caddy Drive Bay SATA', hint: 'Klik slot SATA 6Gbps di kanan bawah interior casing PC.' },
            { type: 'plug', part: 'ssd_new', socket: 'sata', title: 'Masukkan SSD 512GB ke Bay SATA', hint: 'Seret SSD SATA III 512GB lalu dorong masuk ke Drive Bay SATA.' },
            { type: 'click', target: 'btn_pc_power', title: 'Nyalakan PC & Inisialisasi Volume', hint: 'Klik tombol POWER ON hijau di kiri atas motherboard.' }
          ]
        }
      },
      {
        keluhan: 'Semua situs HTTPS ditolak browser: NET::ERR_CERT_DATE_INVALID.',
        temuan: 'Baterai CMOS lemah membuat jam sistem mundur ke tahun 2015.',
        opsi: ['Sinkronkan ulang jam sistem ke server NTP (w32tm /resync)', 'Matikan fitur keamanan HTTPS', 'Ganti kabel UTP'],
        why: 'Sertifikat TLS memiliki rentang validitas (Not Before / Not After); jam sistem yang meleset membuat sertifikat sah dianggap belum berlaku.',
        artikel: 'Layanan Windows Time (W32Time) menyinkronkan waktu lokal menggunakan protokol NTP (UDP port 123). Perintah "w32tm /resync" memaksa penyelarasan jam detik itu juga.',
        bench: {
          station: 'monitor_rear',
          parts: [
            { id: 'hdmi_ok', kind: 'hdmi', label: 'Kabel HDMI (Terpasang)', installedIn: 'hdmi' }
          ],
          steps: [
            { type: 'click', target: 'btn_mon_input', title: 'Buka Pengaturan Waktu Sistem', hint: 'Klik tombol INPUT SRC pada panel monitor.' },
            { type: 'cmd', cmdKey: 'w32tm /resync', title: 'Sinkronisasi Waktu NTP', hint: 'Ketik w32tm /resync di Terminal CLI.' },
            { type: 'click', target: 'btn_mon_led', title: 'Verifikasi Koneksi HTTPS Aman', hint: 'Klik tombol CEK LED pada monitor.' }
          ]
        }
      },
      {
        keluhan: 'Network Drive Z: bertanda silang merah tidak bisa dibuka.',
        temuan: 'Internet lancar, tetapi sesi SMB ke File Server terputus setelah server sempat reboot.',
        opsi: ['Uji ping ke file server, cek daftar net use, lalu petakan ulang Drive Z', 'Instal ulang Windows', 'Ganti layar monitor'],
        why: 'Memastikan konektivitas ICMP dan memeriksa sesi SMB lewat "net use" mempercepat pemulihan drive bersama.',
        artikel: 'Protokol SMB (Server Message Block, TCP port 445) digunakan Windows untuk berbagi berkas di jaringan. Utilitas CLI "net use" menampilkan serta menghubungkan kembali mapped drive.',
        bench: {
          station: 'server_rack',
          parts: [
            { id: 'srv_lan', kind: 'rj45', label: 'Uplink File Server', installedIn: 'srv_lan' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'Tes ping', title: 'Uji Keterjangkauan File Server', hint: 'Ketik ping 192.168.1.10 di Terminal CLI.' },
            { type: 'cmd', cmdKey: 'Lihat net use', title: 'Periksa Sesi SMB (net use)', hint: 'Ketik net use di Terminal CLI.' },
            { type: 'click', target: 'btn_srv_map', title: 'Sambungkan Ulang Share Drive Z:', hint: 'Klik tombol STORAGE biru pada Rak Server.' }
          ]
        }
      },
      {
        keluhan: 'Tamu dan laptop baru di ruang rapat tidak mendapat IP.',
        temuan: 'Scope DHCP /24 hanya mengizinkan 100 alamat dan seluruh lease sedang penuh.',
        opsi: ['Periksa tabel gateway, perluas cakupan pool DHCP, lalu ipconfig /renew', 'Ganti seluruh kabel switch', 'Matikan server DHCP'],
        why: 'Ketika DHCP pool kehabisan alamat kosong (exhausted), permintaan klien baru ditolak sampai scope diperluas atau durasi lease dipersingkat.',
        artikel: 'Pada jaringan kantor dengan mobilitas tinggi, masa sewa (lease time) DHCP sebaiknya diatur pendek (misal 2-8 jam) agar IP perangkat yang sudah pergi segera kembali ke pool.',
        bench: {
          station: 'router_unit',
          parts: [
            { id: 'lan_ok', kind: 'rj45', label: 'Trunk LAN', installedIn: 'lan1' },
            { id: 'wan_ok', kind: 'rj45', label: 'WAN ISP', installedIn: 'wan' }
          ],
          steps: [
            { type: 'click', target: 'btn_router_gw', title: 'Audit Statistik Lease IP', hint: 'Klik tombol GATEWAY pada Router.' },
            { type: 'click', target: 'btn_router_dhcp', title: 'Perluas Rentang Pool DHCP', hint: 'Klik tombol DHCP POOL hijau pada Router.' },
            { type: 'cmd', cmdKey: 'ipconfig /renew', title: 'Minta Alamat IP Baru dari Klien', hint: 'Ketik ipconfig /renew di Terminal CLI.' }
          ]
        }
      },
      {
        keluhan: 'Akun email staf tidak bisa masuk, muncul pesan Suspended.',
        temuan: 'Sistem menangguhkan akun otomatis setelah mendeteksi percobaan login mencurigakan.',
        opsi: ['Periksa log Admin Console, pulihkan akun staf, dan wajibkan reset sandi', 'Suruh memakai email pribadi', 'Hapus aplikasi browser'],
        why: 'Audit log login di Admin Console memastikan tidak ada pembajakan aktif sebelum akun diaktifkan kembali.',
        artikel: 'Penangguhan otomatis (automated suspension) melindungi organisasi dari serangan brute-force dan pengiriman spam massal apabila kredensial karyawan terindikasi bocor.',
        bench: {
          station: 'server_rack',
          parts: [
            { id: 'srv_lan', kind: 'rj45', label: 'Kabel LAN Direktori', installedIn: 'srv_lan' }
          ],
          steps: [
            { type: 'click', target: 'btn_srv_console', title: 'Audit Log Login di Admin Console', hint: 'Klik tombol ADMIN LOG pada Rak Server.' },
            { type: 'click', target: 'btn_srv_map', title: 'Pulihkan Akun & Paksa Ganti Sandi', hint: 'Klik tombol STORAGE / Direktori pada Rak Server.' }
          ]
        }
      },
      {
        keluhan: 'Staf telanjur mengisi kata sandi kantor di situs undian palsu!',
        temuan: 'Domain situs tersebut adalah halaman phishing yang meniru portal SSO kantor.',
        opsi: ['Hentikan seluruh sesi token aktif, pasang kunci perangkat keras 2FA, lalu kunci kebijakan SSO', 'Tunggu apakah ada masalah', 'Cukup bersihkan riwayat browser'],
        why: 'Mencabut session cookie aktif dan mengaktifkan FIDO2/U2F Hardware Key menggagalkan akses penyerang walau sandi sempat bocor.',
        artikel: 'Kunci keamanan USB berbasis FIDO2 memverifikasi domain asli secara kriptografis, sehingga kebal terhadap serangan phishing situs tiruan (man-in-the-middle).',
        bench: {
          station: 'server_rack',
          virusOnStation: true,
          parts: [
            { id: 'sec_key', kind: 'flashdisk', label: 'Hardware Token FIDO2 (USB)' }
          ],
          steps: [
            { type: 'click', target: 'virus_obj', title: 'Cabut Seluruh Sesi Login Mencurigakan', hint: 'Klik hologram ancaman di Scanner Antivirus (samping kanan Server) untuk memutus sesi penyerang.' },
            { type: 'plug', part: 'sec_key', socket: 'srv_usb', title: 'Pasang Hardware Token 2FA ke Port USB', hint: 'Seret Hardware Token FIDO2 lalu tancapkan ke port USB SEC Server.' },
            { type: 'click', target: 'btn_srv_console', title: 'Aktifkan Kebijakan Wajib 2FA', hint: 'Klik tombol ADMIN LOG pada Rak Server.' }
          ]
        }
      },
      {
        divGroup: 'creative',
        screenFault: 'print',
        keluhan: 'Faktur pajak & laporan keuangan divisi Akuntansi macet total di antrean printer!',
        temuan: 'Layanan Print Spooler hang dengan 14 dokumen tertahan dan kabel USB data printer longgar.',
        opsi: ['Pasang kabel USB printer, hentikan layanan spooler, lalu nyalakan ulang spooler', 'Ganti kabel HDMI monitor', 'Cabut kabel daya server utama'],
        why: 'Menghentikan dan memulai ulang Print Spooler membersihkan berkas antrean korup setelah koneksi fisik USB dipastikan stabil.',
        artikel: 'Perintah "net stop spooler" dan "net start spooler" di Windows me-reset subsistem antrean cetak tanpa perlu me-restart seluruh komputer Akuntansi.',
        bench: {
          station: 'printer_unit',
          parts: [
            { id: 'usb_tax', kind: 'usb', label: 'Kabel USB Data Printer Pajak' },
            { id: 'lan_extra', kind: 'rj45', label: 'Kabel LAN Cadangan' }
          ],
          steps: [
            { type: 'plug', part: 'usb_tax', socket: 'usb_p', title: 'Pasang Kabel USB ke Port Printer', hint: 'Seret Kabel USB Data ke port USB Printer.' },
            { type: 'cmd', cmdKey: 'net stop spooler', title: 'Hentikan Print Spooler', hint: 'Ketik net stop spooler di Terminal CLI.' },
            { type: 'cmd', cmdKey: 'net start spooler', title: 'Jalankan Ulang Print Spooler', hint: 'Ketik net start spooler di Terminal CLI.' }
          ]
        }
      },
      {
        divGroup: 'cyber',
        screenFault: 'sec',
        keluhan: 'Tim DevSecOps tidak bisa masuk ke bastion server keamanan (SSH Port 22 terblokir)!',
        temuan: 'Aturan firewall UFW pada node keamanan baru belum menambahkan whitelist untuk port 22/tcp.',
        opsi: ['Periksa aturan UFW aktif, izinkan port 22/tcp secara spesifik, lalu cek log konsol', 'Matikan firewall di seluruh perusahaan', 'Cabut seluruh kabel switch'],
        why: 'Prinsip Zero-Trust & Least Privilege hanya membuka port administrasi terenkripsi (SSH 22/tcp) tanpa menonaktifkan proteksi firewall.',
        artikel: 'Firewall UFW memblokir semua koneksi masuk secara default. Menambahkan aturan spesifik "sudo ufw allow 22/tcp" menjaga permukaan serangan tetap minimal.',
        bench: {
          station: 'server_rack',
          parts: [
            { id: 'srv_sec_lan', kind: 'rj45', label: 'Kabel LAN Bastion SOC', installedIn: 'srv_lan' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'Cek status ufw', title: 'Audit Aturan UFW (ufw status)', hint: 'Ketik sudo ufw status di Terminal CLI.' },
            { type: 'cmd', cmdKey: 'Izinkan SSH', title: 'Buka Port 22/tcp (ufw allow)', hint: 'Ketik sudo ufw allow 22/tcp di Terminal CLI.' },
            { type: 'click', target: 'btn_srv_console', title: 'Verifikasi Login Bastion SOC', hint: 'Klik tombol ADMIN LOG pada Rak Server.' }
          ]
        }
      },
      {
        divGroup: 'rnd',
        screenFault: 'hw',
        keluhan: 'Server GPU Riset AI penuh 100% saat menyimpan checkpoint model terbaru!',
        temuan: 'Partisi root kehabisan ruang akibat log & checkpoint; tersedia slot SATA kosong untuk SSD NVMe/Enterprise tambahan.',
        opsi: ['Cek pemakaian disk (df -h), pasang SSD checkpoint ke bay SATA, lalu aktifkan volume baru', 'Hapus sistem operasi Linux', 'Ganti mouse wireless peneliti'],
        why: 'Memindahkan penyimpanan checkpoint AI ke drive SATA/SSD terdedikasi mencegah partisi sistem utama terkunci.',
        artikel: 'Perintah "df -h" memperlihatkan kapasitas terpakai tiap mount point agar engineer dapat memasang drive penyimpanan baru secara tepat sasaran.',
        bench: {
          station: 'pc_open',
          parts: [
            { id: 'ssd_ckpt', kind: 'ssd', label: 'SSD Checkpoint AI 4TB' },
            { id: 'ram_ok', kind: 'ram', label: 'RAM DDR4 ECC (Terpasang)', installedIn: 'ram' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'Cek ruang disk', title: 'Periksa Kapasitas Disk (df -h)', hint: 'Ketik df -h di Terminal CLI.' },
            { type: 'plug', part: 'ssd_ckpt', socket: 'sata', title: 'Pasang SSD Checkpoint ke Bay SATA', hint: 'Seret SSD Checkpoint AI ke slot SATA 6Gbps.' },
            { type: 'click', target: 'btn_pc_power', title: 'Mount Volume & Uji Stabilitas Node', hint: 'Klik tombol POWER ON pada motherboard.' }
          ]
        }
      }
    ],

    /* ===================== TIER 2: LANJUT (LEVEL 8-10) ===================== */
    [
      {
        keluhan: 'PC Divisi Keuangan gagal mengakses server akuntansi internal.',
        temuan: 'Setelah meja dipindah, kabel patch PC tersebut tertancap di Port 1 (VLAN 99 Tamu).',
        opsi: ['Cabut kabel patch dari Port VLAN Tamu lalu pindahkan ke Port 5 (VLAN 20 Keuangan)', 'Matikan fitur VLAN di seluruh kantor', 'Ganti kartu LAN komputer'],
        why: 'Access port pada managed switch menetapkan tag IEEE 802.1Q sesuai port fisik tempat kabel menancap.',
        artikel: 'Segmentasi VLAN (Virtual LAN) memisahkan broadcast domain secara logis di switch Layer 2 sehingga jaringan Tamu tidak dapat menyentuh server sensitif seperti Keuangan.',
        bench: {
          station: 'switch_rack',
          parts: [
            { id: 'patch_fin', kind: 'rj45', label: 'Kabel Patch PC Keuangan', installedIn: 'sw_guest' },
            { id: 'usb_extra', kind: 'usb', label: 'Kabel Konsol Serial USB' }
          ],
          steps: [
            { type: 'unplug', part: 'patch_fin', socket: 'sw_guest', title: 'Cabut dari Port 1 (VLAN Tamu)', hint: 'Tarik keluar Kabel Patch dari Port P1 TAMU pada Managed Switch.' },
            { type: 'plug', part: 'patch_fin', socket: 'sw_fin', title: 'Pasang ke Port 5 (VLAN Keuangan)', hint: 'Seret Kabel Patch lalu tancapkan ke Port P5 KEU bertanda hijau.' },
            { type: 'cmd', cmdKey: 'Tes ping', title: 'Uji Koneksi ke Subnet Keuangan', hint: 'Ketik ping 10.20.1.5 di Terminal CLI.' }
          ]
        }
      },
      {
        keluhan: 'Seluruh jaringan satu lantai lumpuh, LED switch berkedip liar serentak!',
        temuan: 'Ditemukan satu kabel UTP yang kedua ujungnya menancap kembali ke switch yang sama.',
        opsi: ['Identifikasi port loop, cabut kabel pemicu loop, lalu aktifkan Spanning Tree Protocol (STP)', 'Matikan semua komputer staf', 'Ganti alamat IP router'],
        why: 'Topologi melingkar pada Layer 2 tanpa STP menyebabkan frame broadcast berputar tanpa henti (Broadcast Storm) hingga MAC table kolaps.',
        artikel: 'Protokol STP (IEEE 802.1D / RSTP 802.1w) bertukar frame BPDU antar switch untuk mendeteksi jalur ganda dan otomatis memblokir port redundan agar tidak terjadi loop.',
        bench: {
          station: 'switch_rack',
          parts: [
            { id: 'loop_cable', kind: 'rj45', label: 'Kabel Patch Loop Storm', installedIn: 'sw_loop' },
            { id: 'uplink_ok', kind: 'rj45', label: 'Kabel Uplink Core', installedIn: 'sw_fin' }
          ],
          steps: [
            { type: 'click', target: 'sock_sw_loop', title: 'Inspeksi Port P3 LOOP Merah', hint: 'Klik Port P3 LOOP yang menyala merah pada Switch.' },
            { type: 'unplug', part: 'loop_cable', socket: 'sw_loop', title: 'Cabut Kabel Pemicu Loop', hint: 'Tarik keluar Kabel Patch Loop Storm dari Port P3 LOOP.' },
            { type: 'click', target: 'btn_sw_stp', title: 'Aktifkan Proteksi Spanning Tree (STP)', hint: 'Klik tombol STP / VLAN di sisi kanan Switch.' }
          ]
        }
      },
      {
        keluhan: 'Darurat! Berkas di File Server sedang dienkripsi ransomware!',
        temuan: 'Muncul catatan tebusan dan trafik SMB keluar melonjak tajam.',
        opsi: ['Cabut fisik kabel LAN server detik ini juga, hentikan proses ransomware, lalu catat log insiden', 'Transfer uang tebusan kripto', 'Langsung timpa dari backup saat masih online'],
        why: 'Mencabut kabel Ethernet eth0 memutus penyebaran enkripsi ke network share dan NAS cadangan dalam hitungan detik.',
        artikel: 'Ransomware modern memindai seluruh share SMB/NFS yang terhubung untuk ikut mengenkripsi backup online. Isolasi fisik Layer 1 adalah langkah penyelamatan paling krusial.',
        bench: {
          station: 'server_rack',
          virusOnStation: true,
          parts: [
            { id: 'srv_lan', kind: 'rj45', label: 'Kabel Uplink ETH0 Server', installedIn: 'srv_lan' },
            { id: 'forensic_usb', kind: 'flashdisk', label: 'USB Forensik Read-Only' }
          ],
          steps: [
            { type: 'unplug', part: 'srv_lan', socket: 'srv_lan', title: 'Cabut Kabel ETH0 LAN Server!', hint: 'Tarik segera Kabel Uplink dari port ETH0 LAN Rak Server.' },
            { type: 'click', target: 'virus_obj', title: 'Matikan Proses Enkripsi Malware', hint: 'Klik hologram ransomware di Scanner Antivirus (samping kanan Server) untuk menghentikannya.' },
            { type: 'click', target: 'btn_srv_console', title: 'Simpan Bukti Forensik & Lapor', hint: 'Klik tombol ADMIN LOG pada Rak Server.' }
          ]
        }
      },
      {
        keluhan: 'Workstation di subnet baru /26 tidak bisa keluar ke internet.',
        temuan: 'IP host 192.168.10.70/26, tetapi gateway masih mengarah ke 192.168.10.1.',
        opsi: ['Hitung ukuran blok /26 (64 alamat), ubah gateway ke 192.168.10.65, lalu uji ping', 'Ubah subnet mask ke /30', 'Matikan layanan DHCP'],
        why: 'Subnet /26 (255.255.255.192) memecah jaringan per 64 alamat: blok kedua dimulai dari .64 (network) hingga .127 (broadcast), sehingga gateway harus berada di .65-.126.',
        artikel: 'Rumus ukuran blok CIDR IPv4 adalah 2^(32 - prefix). Untuk /26: 2^(32-26) = 2^6 = 64 alamat total (62 host valid setelah dikurangi alamat Network dan Broadcast).',
        bench: {
          station: 'router_unit',
          parts: [
            { id: 'lan_ok', kind: 'rj45', label: 'Kabel Sub-Interface /26', installedIn: 'lan1' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'Hitung blok /26', title: 'Masukkan Jumlah Alamat Blok /26', hint: 'Ketik angka jumlah total alamat per blok /26 (64) di Terminal CLI.' },
            { type: 'click', target: 'btn_router_gw', title: 'Setel IP Gateway ke 192.168.10.65', hint: 'Klik tombol GATEWAY biru pada Router.' },
            { type: 'cmd', cmdKey: 'Tes ping', title: 'Tes Ping ke Gateway .65', hint: 'Ketik ping 192.168.10.65 di Terminal CLI.' }
          ]
        }
      },
      {
        keluhan: 'Arsitek jaringan meminta prefix paling efisien untuk 25 host.',
        temuan: 'Ruang alamat IP publik/privat terbatas dan tidak boleh terbuang sia-sia.',
        opsi: ['Terapkan subnet /27 yang menyediakan tepat 30 host valid', 'Terapkan subnet /28 (14 host)', 'Terapkan subnet /25 (126 host)'],
        why: '/28 hanya menampung 14 host (kurang), sedangkan /27 memberi 2^5 - 2 = 30 host valid yang pas dan hemat untuk 25 komputer.',
        artikel: 'Perencanaan VLSM (Variable Length Subnet Mask) mengalokasikan prefix sesuai kebutuhan riil tiap divisi agar ruang alamat IP tidak cepat habis.',
        bench: {
          station: 'switch_rack',
          parts: [
            { id: 'patch_ok', kind: 'rj45', label: 'Kabel Trunk VLAN', installedIn: 'sw_fin' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'Hitung host', title: 'Masukkan Kapasitas Host Valid /27', hint: 'Ketik jumlah host valid pada /27 (30) di Terminal CLI.' },
            { type: 'click', target: 'btn_sw_stp', title: 'Simpan Profil VLSM /27 ke Switch', hint: 'Klik tombol STP / VLAN pada Managed Switch.' }
          ]
        }
      },
      {
        keluhan: 'Portal internal menampilkan HTTP 502 Bad Gateway.',
        temuan: 'Reverse proxy Nginx berjalan normal, tetapi worker service PHP-FPM berhenti.',
        opsi: ['Baca error.log Nginx lalu nyalakan kembali daemon PHP-FPM', 'Ganti nama domain portal', 'Drop seluruh tabel database'],
        why: 'Kode status 502 menandakan gateway/proxy (Nginx) gagal menerima respons dari upstream FastCGI socket (PHP-FPM).',
        artikel: 'Pada arsitektur LEMP (Linux, Nginx, MySQL, PHP-FPM), Nginx meneruskan skrip dinamis ke soket PHP-FPM. Memeriksa /var/log/nginx/error.log langsung memastikan titik gagal upstream.',
        bench: {
          station: 'server_rack',
          parts: [
            { id: 'srv_lan', kind: 'rj45', label: 'Uplink Web Server', installedIn: 'srv_lan' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'Cek log Nginx', title: 'Periksa /var/log/nginx/error.log', hint: 'Ketik tail /var/log/nginx/error.log di Terminal CLI.' },
            { type: 'cmd', cmdKey: 'Start PHP-FPM', title: 'Hidupkan Layanan PHP-FPM', hint: 'Ketik sudo systemctl start php-fpm di Terminal CLI.' },
            { type: 'click', target: 'btn_srv_console', title: 'Verifikasi Respons HTTP 200 OK', hint: 'Klik tombol ADMIN LOG pada Rak Server.' }
          ]
        }
      },
      {
        keluhan: 'Aplikasi ERP gagal terhubung: Connection Refused pada port 3306.',
        temuan: 'Host database merespons ping, namun port TCP 3306 tertutup.',
        opsi: ['Cek status systemd MySQL/MariaDB lalu jalankan layanannya', 'Ganti IP server ERP', 'Format ulang partisi data'],
        why: 'Paket TCP RST (Connection Refused) menunjukkan OS hidup tetapi daemon database belum mendengarkan (listen) pada port 3306.',
        artikel: 'Berbeda dari Connection Timed Out (biasanya diblokir firewall atau rute putus), Connection Refused berarti paket sampai ke tujuan tetapi tidak ada proses aktif di port tersebut.',
        bench: {
          station: 'server_rack',
          parts: [
            { id: 'srv_lan', kind: 'rj45', label: 'Kabel LAN DB Server', installedIn: 'srv_lan' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'Status MySQL', title: 'Periksa Status Daemon MySQL', hint: 'Ketik systemctl status mysql di Terminal CLI.' },
            { type: 'cmd', cmdKey: 'Start MySQL', title: 'Jalankan Service MySQL', hint: 'Ketik sudo systemctl start mysql di Terminal CLI.' },
            { type: 'click', target: 'btn_srv_console', title: 'Konfirmasi Socket 3306 Listening', hint: 'Klik tombol ADMIN LOG pada Rak Server.' }
          ]
        }
      },
      {
        keluhan: 'Server gagal menulis transaksi baru, disk root (/) penuh 100%.',
        temuan: 'Berkas log tidak pernah dirotasi; tersedia bay SATA kosong untuk drive khusus /var/log.',
        opsi: ['Cek pemakaian partisi (df -h), pasang SSD khusus log ke bay SATA, lalu aktifkan logrotate', 'Reboot server berkali-kali', 'Tambah modul RAM saja'],
        why: 'Memisahkan volume /var/log ke SSD tersendiri dan mengaktifkan logrotate mencegah log aplikasi melumpuhkan partisi sistem utama.',
        artikel: 'Utilitas Linux "df -h" menampilkan sisa kapasitas filesystem dalam satuan human-readable (GB/MB), sedangkan daemon logrotate mengompresi dan memangkas log harian secara terjadwal.',
        bench: {
          station: 'pc_open',
          parts: [
            { id: 'ssd_log', kind: 'ssd', label: 'SSD Enterprise /var/log' },
            { id: 'ram_ok', kind: 'ram', label: 'RAM ECC (Terpasang)', installedIn: 'ram' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'Cek ruang disk', title: 'Periksa Kapasitas Partisi (df -h)', hint: 'Ketik df -h di Terminal CLI.' },
            { type: 'plug', part: 'ssd_log', socket: 'sata', title: 'Pasang SSD Log ke Bay SATA', hint: 'Seret SSD Enterprise /var/log lalu pasang ke slot SATA 6Gbps.' },
            { type: 'click', target: 'btn_pc_power', title: 'Mount Volume & Terapkan Logrotate', hint: 'Klik tombol POWER ON pada motherboard.' }
          ]
        }
      },
      {
        keluhan: 'Koneksi remote SSH ke server Debian baru selalu ditolak.',
        temuan: 'Akses konsol fisik lancar, namun Uncomplicated Firewall (UFW) belum mengizinkan port 22.',
        opsi: ['Cek status aturan UFW lalu tambahkan izin untuk port 22/tcp (SSH)', 'Matikan seluruh firewall selamanya', 'Instal ulang OS Debian'],
        why: 'Prinsip Least Privilege mengharuskan kita membuka hanya port layanan yang dibutuhkan (22/tcp) tanpa melucuti seluruh firewall.',
        artikel: 'UFW adalah antarmuka manajemen nftables/iptables di Debian & Ubuntu. Perintah "sudo ufw allow 22/tcp" membuka trafik administrasi SSH terenkripsi secara spesifik.',
        bench: {
          station: 'server_rack',
          parts: [
            { id: 'srv_lan', kind: 'rj45', label: 'Kabel LAN Server Debian', installedIn: 'srv_lan' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'Cek status ufw', title: 'Periksa Aturan Aktif UFW', hint: 'Ketik sudo ufw status di Terminal CLI.' },
            { type: 'cmd', cmdKey: 'Izinkan SSH', title: 'Buka Port 22/tcp di Firewall', hint: 'Ketik sudo ufw allow 22/tcp di Terminal CLI.' },
            { type: 'click', target: 'btn_srv_console', title: 'Uji Sesi Remote SSH', hint: 'Klik tombol ADMIN LOG pada Rak Server.' }
          ]
        }
      },
      {
        keluhan: 'Aplikasi web Laravel gagal dimuat dengan HTTP 500.',
        temuan: 'laravel.log mencatat "Permission denied" saat proses www-data menulis ke storage/logs.',
        opsi: ['Audit log aplikasi lalu perbaiki kepemilikan (chown) dan izin folder storage & bootstrap/cache', 'Beri izin chmod 777 ke seluruh folder root', 'Minta user ganti perangkat'],
        why: 'Memberi izin 777 membuka celah eksekusi skrip berbahaya; cukup berikan hak tulis kepada akun service web server pada direktori storage dan cache.',
        artikel: 'Di lingkungan produksi Linux, proses PHP-FPM berjalan di bawah user non-root (seperti www-data) sehingga membutuhkan kepemilikan grup yang tepat (chmod 775) khusus pada direktori tulis.',
        bench: {
          station: 'server_rack',
          parts: [
            { id: 'srv_lan', kind: 'rj45', label: 'Kabel LAN App Node', installedIn: 'srv_lan' }
          ],
          steps: [
            { type: 'click', target: 'btn_srv_console', title: 'Periksa Baris Error di laravel.log', hint: 'Klik tombol ADMIN LOG pada Rak Server.' },
            { type: 'click', target: 'btn_srv_map', title: 'Setel Kepemilikan www-data pada Storage', hint: 'Klik tombol STORAGE pada Rak Server.' }
          ]
        }
      },
      {
        divGroup: 'cyber',
        screenFault: 'sec',
        keluhan: 'Serangan Ransomware terdeteksi mengenkripsi repositori riset di node SOC!',
        temuan: 'Proses enkripsi aktif di memori & trafik C2 mengalir melalui port manajemen eth0.',
        opsi: ['Cabut kabel eth0 untuk isolasi total, hentikan proses ransomware, lalu audit log keamanan', 'Restart komputer lalu bayar tebusan', 'Tukar kabel monitor HDMI'],
        why: 'Isolasi fisik port manajemen eth0 menghentikan penyebaran ransomware ke segmen server lain sebelum proses dihentikan.',
        artikel: 'Respons insiden ransomware prioritas tinggi selalu memutus akses jaringan server terlebih dahulu, menghentikan proses berbahaya, dan mengaudit log forensik sebelum pemulihan backup.',
        bench: {
          station: 'server_rack',
          virusOnStation: true,
          parts: [
            { id: 'srv_eth0', kind: 'rj45', label: 'Kabel ETH0 Terinfeksi', installedIn: 'srv_lan' },
            { id: 'usb_forensic', kind: 'flashdisk', label: 'Token Forensik SOC' }
          ],
          steps: [
            { type: 'unplug', part: 'srv_eth0', socket: 'srv_lan', title: 'Cabut Kabel ETH0 (Isolasi Total)', hint: 'Tarik keluar Kabel ETH0 dari port LAN Rak Server.' },
            { type: 'click', target: 'virus_obj', title: 'Hentikan Enkripsi Ransomware', hint: 'Klik hologram ransomware di Scanner Antivirus (samping kanan Server).' },
            { type: 'plug', part: 'usb_forensic', socket: 'srv_usb', title: 'Pasang Token Forensik 2FA', hint: 'Seret Token Forensik ke port USB SEC Rak Server.' }
          ]
        }
      },
      {
        divGroup: 'rnd',
        screenFault: 'net',
        keluhan: 'Video conference Direksi & akses dashboard cloud AI terputus (DNS & IP konflik)!',
        temuan: 'Cache DNS kadaluarsa dan workstation Direksi menerima lease IP usang dari router.',
        opsi: ['Flush cache DNS (ipconfig /flushdns), perbarui IP (ipconfig /renew), lalu cek koneksi', 'Bongkar monitor OLED Direksi', 'Matikan AC ruangan'],
        why: 'Membersihkan cache DNS dan meminta lease IP baru dari DHCP Server memulihkan resolusi domain layanan cloud rapat Direksi.',
        artikel: 'Kombinasi perintah "ipconfig /flushdns" dan "ipconfig /renew" membersihkan entri DNS basi sekaligus memperbarui konfigurasi IPv4 dari DHCP.',
        bench: {
          station: 'router_unit',
          parts: [
            { id: 'lan_dir', kind: 'rj45', label: 'Kabel Uplink VIP Direksi', installedIn: 'lan1' }
          ],
          steps: [
            { type: 'cmd', cmdKey: 'ipconfig /flushdns', title: 'Bersihkan Cache DNS (flushdns)', hint: 'Ketik ipconfig /flushdns di Terminal CLI.' },
            { type: 'cmd', cmdKey: 'ipconfig /renew', title: 'Perbarui Alamat IP (ipconfig /renew)', hint: 'Ketik ipconfig /renew di Terminal CLI.' },
            { type: 'click', target: 'btn_router_gw', title: 'Konfirmasi Rute Gateway VIP', hint: 'Klik tombol GATEWAY pada Router.' }
          ]
        }
      }
    ]
  ];

  // Auto-classify any case's visual monitor fault type & division affinity!
  function faultVisualOf(c) {
    if (!c) return 'net';
    if (c.screenFault) return c.screenFault;
    const txt = (c.keluhan + ' ' + c.temuan).toLowerCase();
    if (c.bench && c.bench.virusOnStation) return 'virus';
    if (c.bench && c.bench.station === 'monitor_rear' || /monitor|layar|hdmi|display/.test(txt)) return 'display';
    if (c.bench && c.bench.station === 'printer_unit' || /print|cetak|spooler/.test(txt)) return 'print';
    if (c.bench && c.bench.station === 'pc_open' || /ram|beep|ssd|disk|psu|daya|mati|panas/.test(txt)) return 'hw';
    if (/ssh|ufw|firewall|login|ransom|akses|izin|permission|keamanan/.test(txt)) return 'sec';
    return 'net';
  }

  function caseDivisionOf(c) {
    if (c.divGroup) return c.divGroup;
    const ft = faultVisualOf(c);
    if (ft === 'virus' || ft === 'sec') return 'cyber';
    if (ft === 'display' || ft === 'print') return 'creative';
    if (ft === 'hw') return 'rnd';
    return 'it';
  }

  function pickCasesForDesks(tier, deskConfigs, targetIndices, rng) {
    const pool = DATA[tier] ? DATA[tier].slice() : DATA[0].slice();
    const used = new Set();
    const out = Array(deskConfigs.length).fill(null);

    targetIndices.forEach(idx => {
      const div = deskConfigs[idx].divGroup || 'it';
      // Prefer unused cases matching this division's theme; fall back to any unused case in tier!
      const matching = pool.filter(c => !used.has(c) && caseDivisionOf(c) === div);
      const fallback = pool.filter(c => !used.has(c));
      const candidates = matching.length > 0 ? matching : fallback;
      if (candidates.length === 0) return;
      const chosen = candidates[Math.floor(rng() * candidates.length)];
      used.add(chosen);
      out[idx] = chosen;
    });
    return out;
  }

  return {
    TIER,
    tierOf,
    CMD,
    DATA,
    faultVisualOf,
    caseDivisionOf,
    pickCasesForDesks
  };
})();
