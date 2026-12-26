<?php

namespace Database\Seeders;

use App\Models\Room;
use Illuminate\Database\Seeder;

class RoomSeeder extends Seeder
{
    public function run(): void
    {
        self::seedDefaults();
    }

    public static function seedDefaults(): void
    {
        $rooms = [
            [
                'name' => 'Ruang Diskusi 3B',
                'building' => 'Gedung Cacuk Sudarijanto Lt. 3',
                'capacity' => 10,
                'category' => 'diskusi',
                'status' => 'Tersedia',
                'highlight' => 'Tersedia untuk sesi sore',
                'facilities' => ['Wi-Fi Kampus', 'Smart TV & HDMI', '10 Kursi & Meja'],
                'image_url' => 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => false,
            ],
            [
                'name' => 'Kelas KU2-08',
                'building' => 'GKU Lt. 2',
                'capacity' => 45,
                'category' => 'kelas',
                'status' => 'Tersedia',
                'highlight' => 'Tersedia untuk kelas pengganti',
                'facilities' => ['Wi-Fi Kampus', 'Proyektor & Layar', '45 Kursi Kuliah'],
                'image_url' => 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => false,
            ],
            [
                'name' => 'Aula Manterawu',
                'building' => 'Manterawu Lt. 1',
                'capacity' => 120,
                'category' => 'aula',
                'status' => 'Tersedia',
                'highlight' => 'Cocok untuk acara himpunan',
                'facilities' => ['Wi-Fi Kampus', 'Sound System & Mic', '120 Kursi Auditorium'],
                'image_url' => 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => true,
            ],
            [
                'name' => 'Ruang Diskusi 1A',
                'building' => 'Open Library Lt. 1',
                'capacity' => 6,
                'category' => 'diskusi',
                'status' => 'Terpakai s.d 15.00',
                'highlight' => 'Kosong kembali pukul 15.00',
                'facilities' => ['Wi-Fi Kampus', 'Papan Tulis Kaca', '6 Kursi & Meja'],
                'image_url' => 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => false,
            ],
            [
                'name' => 'Kelas TULT-0502',
                'building' => 'TULT Lt. 5',
                'capacity' => 50,
                'category' => 'kelas',
                'status' => 'Tersedia',
                'highlight' => 'Dilengkapi dual proyektor',
                'facilities' => ['Wi-Fi Kampus', 'Dual Proyektor & HDMI', '50 Kursi Kuliah'],
                'image_url' => 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => false,
            ],
            [
                'name' => 'Aula Damar',
                'building' => 'Gedung Damar Lt. 2',
                'capacity' => 200,
                'category' => 'aula',
                'status' => 'Tersedia',
                'highlight' => 'Kapasitas besar untuk seminar',
                'facilities' => ['Wi-Fi Kampus', 'Sound System & Panggung', '200 Kursi Auditorium'],
                'image_url' => 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => false,
            ],
            [
                'name' => 'Ruang Diskusi 2A',
                'building' => 'Gedung Tokong Nanas Lt. 2',
                'capacity' => 8,
                'category' => 'diskusi',
                'status' => 'Tersedia',
                'highlight' => 'Kosong pukul 15.00 - 18.00',
                'facilities' => ['Wi-Fi Kampus', 'Smart TV & HDMI', '8 Kursi & Meja'],
                'image_url' => 'https://images.unsplash.com/photo-1497215842964-222b430dc094?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => true,
            ],
            [
                'name' => 'Kelas KU3-04',
                'building' => 'Gedung Kuliah Umum Lt. 3',
                'capacity' => 40,
                'category' => 'kelas',
                'status' => 'Tersedia',
                'highlight' => 'Dekat dengan gedung kuliahmu',
                'facilities' => ['Wi-Fi Kampus', 'Proyektor & Layar', '40 Kursi Kuliah'],
                'image_url' => 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => true,
            ],
            [
                'name' => 'Ruang Diskusi OpenLib 2B',
                'building' => 'Open Library Lt. 2',
                'capacity' => 12,
                'category' => 'diskusi',
                'status' => 'Tersedia',
                'highlight' => 'Tenang untuk kerja kelompok',
                'facilities' => ['Wi-Fi Kampus', 'Smart TV & HDMI', '12 Kursi & Meja'],
                'image_url' => 'https://images.unsplash.com/photo-1517502884422-41eaead166d4?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => false,
            ],
            [
                'name' => 'Ruang Rapat Bangkit 2A',
                'building' => 'Gedung Bangkit Lt. 2',
                'capacity' => 16,
                'category' => 'diskusi',
                'status' => 'Tersedia',
                'highlight' => 'Dilengkapi layar konferensi',
                'facilities' => ['Wi-Fi Kampus', 'Conference TV & Mic', '16 Kursi Ergonomis'],
                'image_url' => 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => false,
            ],
            [
                'name' => 'Kelas TULT-0704',
                'building' => 'TULT Lt. 7',
                'capacity' => 55,
                'category' => 'kelas',
                'status' => 'Tersedia',
                'highlight' => 'Cocok untuk kuliah umum & workshop',
                'facilities' => ['Wi-Fi Kampus', 'Dual Proyektor & HDMI', '55 Kursi Kuliah'],
                'image_url' => 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => false,
            ],
            [
                'name' => 'Kelas Cacuk A-203',
                'building' => 'Gedung Cacuk Sudarijanto Lt. 2',
                'capacity' => 36,
                'category' => 'kelas',
                'status' => 'Tersedia',
                'highlight' => 'Pencahayaan nyaman & AC sentral',
                'facilities' => ['Wi-Fi Kampus', 'Proyektor & Papan Tulis', '36 Kursi Kuliah'],
                'image_url' => 'https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => false,
            ],
            [
                'name' => 'Auditorium Bangkit',
                'building' => 'Gedung Bangkit Lt. 1',
                'capacity' => 300,
                'category' => 'aula',
                'status' => 'Tersedia',
                'highlight' => 'Kapasitas besar untuk wisuda & konferensi',
                'facilities' => ['Wi-Fi Kampus', 'LED Screen & Audio Pro', '300 Kursi Teater'],
                'image_url' => 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => false,
            ],
            [
                'name' => 'Aula Tokong Nanas Lt. 4',
                'building' => 'Gedung Tokong Nanas Lt. 4',
                'capacity' => 150,
                'category' => 'aula',
                'status' => 'Tersedia',
                'highlight' => 'Sering dipakai expo & lomba kampus',
                'facilities' => ['Wi-Fi Kampus', 'Sound System & Proyektor', '150 Kursi Auditorium'],
                'image_url' => 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=960&q=80',
                'is_recommended' => false,
            ],
        ];

        foreach ($rooms as $room) {
            Room::updateOrCreate(
                ['name' => $room['name']],
                $room
            );
        }
    }
}
