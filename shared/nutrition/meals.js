    const MEAL_CATALOG = {
      breakfast: [
        {
          id: 'b1', name: 'Telur Rebus, Roti Gandum & Pisang', tags: ['high_protein', 'budget'],
          ingredients: [
            { name: 'Telur Ayam Rebus (per 1 butir ±55g)', qty: 3, unit: 'butir', perInfo: '1 butir: 72 kkal | P 6.3g, K 0.6g, L 5.0g', kcal: 72, p: 6.3, c: 0.6, f: 5.0 },
            { name: 'Roti Gandum Utuh (per 1 lembar ±32g)', qty: 2, unit: 'lembar', perInfo: '1 lembar: 80 kkal | P 3.5g, K 15.0g, L 1.0g', kcal: 80, p: 3.5, c: 15.0, f: 1.0 },
            { name: 'Pisang Cavendish (per 1 buah ±118g)', qty: 1, unit: 'buah', perInfo: '1 buah: 105 kkal | P 1.3g, K 27.0g, L 0.4g', kcal: 105, p: 1.3, c: 27.0, f: 0.4 }
          ],
          steps: 'Rebus telur selama 9 menit dalam air mendidih, panggang roti gandum sebentar, dan sajikan bersama pisang.'
        },
        {
          id: 'b2', name: 'Overnight Oat Protein & Chia', tags: ['high_protein', 'visceral_safe'],
          ingredients: [
            { name: 'Rolled Oat (per 100g)', qty: 0.5, unit: 'x100g', perInfo: '100g: 380 kkal | P 13.0g, K 68.0g, L 7.0g', kcal: 380, p: 13.0, c: 68.0, f: 7.0 },
            { name: 'Whey / Susu Protein Bubuk (per 100g)', qty: 0.3, unit: 'x100g', perInfo: '100g: 410 kkal | P 76.0g, K 12.0g, L 5.0g', kcal: 410, p: 76.0, c: 12.0, f: 5.0 },
            { name: 'Biji Chia (per 100g)', qty: 0.15, unit: 'x100g', perInfo: '100g: 486 kkal | P 17.0g, K 42.0g, L 31.0g', kcal: 486, p: 17.0, c: 42.0, f: 31.0 }
          ],
          steps: 'Campurkan oat, susu/whey, dan biji chia dengan 200 ml air dingin dalam wadah tertutup, simpan di kulkas semalaman.'
        },
        {
          id: 'b3', name: 'Tahu Orak-Arik Sayur & Ubi Kukus', tags: ['visceral_safe', 'budget'],
          ingredients: [
            { name: 'Tahu Putih (per 100g)', qty: 1.5, unit: 'x100g', perInfo: '100g: 76 kkal | P 8.1g, K 1.9g, L 4.8g', kcal: 76, p: 8.1, c: 1.9, f: 4.8 },
            { name: 'Ubi Jalar Kukus (per 100g)', qty: 1.5, unit: 'x100g', perInfo: '100g: 90 kkal | P 2.0g, K 20.7g, L 0.1g', kcal: 90, p: 2.0, c: 20.7, f: 0.1 },
            { name: 'Wortel & Daun Bawang (per 100g)', qty: 0.5, unit: 'x100g', perInfo: '100g: 41 kkal | P 0.9g, K 9.6g, L 0.2g', kcal: 41, p: 0.9, c: 9.6, f: 0.2 }
          ],
          steps: 'Hancurkan tahu kasar, tumis singkat dengan irisan wortel dan daun bawang, lalu sajikan bersama ubi kukus.'
        },
        {
          id: 'b4', name: 'Mass Smoothie Oat, Pisang & Selai Kacang', tags: ['calorie_dense', 'high_protein', 'budget'],
          ingredients: [
            { name: 'Rolled Oat / Havermut (per 100g)', qty: 0.8, unit: 'x100g', perInfo: '100g: 380 kkal | P 13.0g, K 68.0g, L 7.0g', kcal: 380, p: 13.0, c: 68.0, f: 7.0 },
            { name: 'Pisang Cavendish Matang (per 1 buah ±118g)', qty: 1.5, unit: 'buah', perInfo: '1 buah: 105 kkal | P 1.3g, K 27.0g, L 0.4g', kcal: 105, p: 1.3, c: 27.0, f: 0.4 },
            { name: 'Selai Kacang Alami (per 1 sdm ±16g)', qty: 2, unit: 'sdm', perInfo: '1 sdm: 95 kkal | P 4.0g, K 3.2g, L 8.0g', kcal: 95, p: 4.0, c: 3.2, f: 8.0 },
            { name: 'Susu Full Cream / Whey (per 250ml)', qty: 1, unit: 'gelas', perInfo: '1 gelas: 155 kkal | P 8.5g, K 12.0g, L 8.2g', kcal: 155, p: 8.5, c: 12.0, f: 8.2 }
          ],
          steps: 'Blender seluruh bahan hingga halus; solusi padat kalori (±800 kkal) yang mudah diminum tanpa membuat perut cepat begah.'
        }
      ],
      lunch: [
        {
          id: 'l1', name: 'Nasi Putih, Dada Ayam Bakar & Tempe', tags: ['high_protein', 'budget'],
          ingredients: [
            { name: 'Nasi Putih Kukus (per 100g)', qty: 1.5, unit: 'x100g', perInfo: '100g: 130 kkal | P 2.7g, K 28.0g, L 0.3g', kcal: 130, p: 2.7, c: 28.0, f: 0.3 },
            { name: 'Dada Ayam Tanpa Kulit (per 100g)', qty: 1.5, unit: 'x100g', perInfo: '100g: 165 kkal | P 31.0g, K 0.0g, L 3.6g', kcal: 165, p: 31.0, c: 0.0, f: 3.6 },
            { name: 'Tempe Kedelai (per 1 potong ±35g)', qty: 2, unit: 'potong', perInfo: '1 potong: 68 kkal | P 6.8g, K 3.4g, L 3.9g', kcal: 68, p: 6.8, c: 3.4, f: 3.9 }
          ],
          steps: 'Marinasi dada ayam dengan bawang putih dan ketumbar; panggang di teflon anti lengket hingga matang merata.'
        },
        {
          id: 'l2', name: 'Nasi Merah, Ikan Kembung & Sayur Bening', tags: ['visceral_safe', 'budget'],
          ingredients: [
            { name: 'Nasi Merah Kukus (per 100g)', qty: 1.5, unit: 'x100g', perInfo: '100g: 112 kkal | P 2.6g, K 23.5g, L 0.9g', kcal: 112, p: 2.6, c: 23.5, f: 0.9 },
            { name: 'Ikan Kembung Segar (per 100g)', qty: 1.2, unit: 'x100g', perInfo: '100g: 142 kkal | P 21.3g, K 0.0g, L 5.8g', kcal: 142, p: 21.3, c: 0.0, f: 5.8 },
            { name: 'Bayam & Jagung Manis (per 100g)', qty: 1.0, unit: 'x100g', perInfo: '100g: 65 kkal | P 3.0g, K 12.0g, L 0.5g', kcal: 65, p: 3.0, c: 12.0, f: 0.5 }
          ],
          steps: 'Lumuri ikan kembung dengan jeruk nipis dan kunyit lalu panggang; rebus bayam dan jagung dengan temu kunci.'
        },
        {
          id: 'l3', name: 'Kentang Rebus, Sapi Has Dalam & Buncis', tags: ['high_protein', 'visceral_safe'],
          ingredients: [
            { name: 'Kentang Rebus (per 100g)', qty: 2.0, unit: 'x100g', perInfo: '100g: 87 kkal | P 2.0g, K 20.0g, L 0.1g', kcal: 87, p: 2.0, c: 20.0, f: 0.1 },
            { name: 'Daging Sapi Lean / Has Dalam (per 100g)', qty: 1.2, unit: 'x100g', perInfo: '100g: 185 kkal | P 28.5g, K 0.0g, L 7.2g', kcal: 185, p: 28.5, c: 0.0, f: 7.2 },
            { name: 'Buncis Kukus (per 100g)', qty: 1.0, unit: 'x100g', perInfo: '100g: 31 kkal | P 1.8g, K 7.0g, L 0.1g', kcal: 31, p: 1.8, c: 7.0, f: 0.1 }
          ],
          steps: 'Rebus kentang utuh hingga empuk, panggang irisan daging sapi tanpa minyak berlebih, dan kukus buncis.'
        },
        {
          id: 'l4', name: 'Nasi Putih Porsi Ekstra, Ayam Paha Bakar & Alpukat', tags: ['calorie_dense', 'high_protein'],
          ingredients: [
            { name: 'Nasi Putih Kukus (per 100g)', qty: 2.2, unit: 'x100g', perInfo: '100g: 130 kkal | P 2.7g, K 28.0g, L 0.3g', kcal: 130, p: 2.7, c: 28.0, f: 0.3 },
            { name: 'Paha Ayam Tanpa Tulit (per 100g)', qty: 1.5, unit: 'x100g', perInfo: '100g: 195 kkal | P 25.0g, K 0.0g, L 10.2g', kcal: 195, p: 25.0, c: 0.0, f: 10.2 },
            { name: 'Buah Alpukat Segar (per 100g)', qty: 0.8, unit: 'x100g', perInfo: '100g: 160 kkal | P 2.0g, K 8.5g, L 14.7g', kcal: 160, p: 2.0, c: 8.5, f: 14.7 }
          ],
          steps: 'Panggang paha ayam dengan bumbu bawang dan kecap manis tipis, sajikan bersama nasi hangat dan irisan alpukat segar.'
        }
      ],
      dinner: [
        {
          id: 'd1', name: 'Nasi Merah, Ikan Nila Pepes & Kangkung', tags: ['visceral_safe', 'high_protein'],
          ingredients: [
            { name: 'Nasi Merah Kukus (per 100g)', qty: 1.0, unit: 'x100g', perInfo: '100g: 112 kkal | P 2.6g, K 23.5g, L 0.9g', kcal: 112, p: 2.6, c: 23.5, f: 0.9 },
            { name: 'Fillet Ikan Nila (per 100g)', qty: 1.5, unit: 'x100g', perInfo: '100g: 96 kkal | P 20.1g, K 0.0g, L 1.7g', kcal: 96, p: 20.1, c: 0.0, f: 1.7 },
            { name: 'Kangkung Segar (per 100g)', qty: 1.0, unit: 'x100g', perInfo: '100g: 19 kkal | P 2.6g, K 2.0g, L 0.2g', kcal: 19, p: 2.6, c: 2.0, f: 0.2 }
          ],
          steps: 'Bungkus fillet ikan nila dengan bumbu kunyit dan kemangi lalu kukus 20 menit; tumis kangkung cepat dengan 1 sdt minyak zaitun.'
        },
        {
          id: 'd2', name: 'Dada Ayam Suwir, Brokoli & Tahu Kukus', tags: ['high_protein', 'visceral_safe', 'budget'],
          ingredients: [
            { name: 'Dada Ayam Rebus (per 100g)', qty: 1.5, unit: 'x100g', perInfo: '100g: 165 kkal | P 31.0g, K 0.0g, L 3.6g', kcal: 165, p: 31.0, c: 0.0, f: 3.6 },
            { name: 'Brokoli Kukus (per 100g)', qty: 1.0, unit: 'x100g', perInfo: '100g: 34 kkal | P 2.8g, K 6.6g, L 0.4g', kcal: 34, p: 2.8, c: 6.6, f: 0.4 },
            { name: 'Tahu Putih (per 1 potong ±60g)', qty: 2, unit: 'potong', perInfo: '1 potong: 46 kkal | P 4.8g, K 1.1g, L 2.9g', kcal: 46, p: 4.8, c: 1.1, f: 2.9 }
          ],
          steps: 'Rebus dada ayam dengan daun salam lalu suwir; kukus brokoli dan tahu selama 6 menit agar nutrisi terjaga.'
        },
        {
          id: 'd3', name: 'Tongkol / Salmon Panggang & Sayur Hijau', tags: ['high_protein', 'visceral_safe'],
          ingredients: [
            { name: 'Ikan Tongkol / Salmon (per 100g)', qty: 1.3, unit: 'x100g', perInfo: '100g: 158 kkal | P 24.5g, K 0.0g, L 6.2g', kcal: 158, p: 24.5, c: 0.0, f: 6.2 },
            { name: 'Quinoa / Beras Campur Matang (per 100g)', qty: 1.0, unit: 'x100g', perInfo: '100g: 120 kkal | P 4.4g, K 21.3g, L 1.9g', kcal: 120, p: 4.4, c: 21.3, f: 1.9 },
            { name: 'Kacang Panjang / Asparagus (per 100g)', qty: 1.0, unit: 'x100g', perInfo: '100g: 25 kkal | P 2.4g, K 4.1g, L 0.2g', kcal: 25, p: 2.4, c: 4.1, f: 0.2 }
          ],
          steps: 'Panggang ikan dengan perasan lemon dan lada hitam, sajikan bersama biji-bijian matang dan sayuran hijau.'
        },
        {
          id: 'd4', name: 'Nasi Putih, Telur Dadar Daging Cincang & Tempe', tags: ['calorie_dense', 'high_protein', 'budget'],
          ingredients: [
            { name: 'Nasi Putih Kukus (per 100g)', qty: 2.0, unit: 'x100g', perInfo: '100g: 130 kkal | P 2.7g, K 28.0g, L 0.3g', kcal: 130, p: 2.7, c: 28.0, f: 0.3 },
            { name: 'Telur Ayam (per 1 butir ±55g)', qty: 3, unit: 'butir', perInfo: '1 butir: 72 kkal | P 6.3g, K 0.6g, L 5.0g', kcal: 72, p: 6.3, c: 0.6, f: 5.0 },
            { name: 'Daging Sapi Cincang (per 100g)', qty: 0.8, unit: 'x100g', perInfo: '100g: 215 kkal | P 24.0g, K 0.0g, L 13.0g', kcal: 215, p: 24.0, c: 0.0, f: 13.0 },
            { name: 'Tempe Kedelai (per 1 potong ±35g)', qty: 2, unit: 'potong', perInfo: '1 potong: 68 kkal | P 6.8g, K 3.4g, L 3.9g', kcal: 68, p: 6.8, c: 3.4, f: 3.9 }
          ],
          steps: 'Kocok telur bersama daging cincang dan daun bawang, masak dadar di teflon, lalu sajikan bersama nasi hangat dan tempe.'
        }
      ],
      snack: [
        {
          id: 's1', name: 'Greek Yogurt Plain & Kacang Almond', tags: ['visceral_safe'],
          ingredients: [
            { name: 'Greek Yogurt Plain (per 100g)', qty: 1.5, unit: 'x100g', perInfo: '100g: 87 kkal | P 9.3g, K 5.3g, L 2.7g', kcal: 87, p: 9.3, c: 5.3, f: 2.7 },
            { name: 'Kacang Almond Panggang (per 100g)', qty: 0.15, unit: 'x100g', perInfo: '100g: 579 kkal | P 21.2g, K 21.6g, L 49.9g', kcal: 579, p: 21.2, c: 21.6, f: 49.9 }
          ],
          steps: 'Sajikan Greek yogurt dingin dengan taburan kacang almond panggang cincang tanpa tambahan gula.'
        },
        {
          id: 's3', name: 'Roti Panggang Selai Kacang, Madu & Susu', tags: ['calorie_dense', 'budget'],
          ingredients: [
            { name: 'Roti Gandum / Tawar Tebal (per 1 lembar ±35g)', qty: 2, unit: 'lembar', perInfo: '1 lembar: 88 kkal | P 3.2g, K 16.0g, L 1.2g', kcal: 88, p: 3.2, c: 16.0, f: 1.2 },
            { name: 'Selai Kacang Alami (per 1 sdm ±16g)', qty: 2, unit: 'sdm', perInfo: '1 sdm: 95 kkal | P 4.0g, K 3.2g, L 8.0g', kcal: 95, p: 4.0, c: 3.2, f: 8.0 },
            { name: 'Susu Full Cream (per 250ml)', qty: 1, unit: 'gelas', perInfo: '1 gelas: 155 kkal | P 8.5g, K 12.0g, L 8.2g', kcal: 155, p: 8.5, c: 12.0, f: 8.2 }
          ],
          steps: 'Oleskan selai kacang pada roti panggang hangat dan dampingi segelas susu untuk menambah ±520 kkal sebelum tidur.'
        },
        {
          id: 's2', name: 'Edamame Rebus & Susu Kedelai', tags: ['visceral_safe', 'budget', 'high_protein'],
          ingredients: [
            { name: 'Edamame Kupas Rebus (per 100g)', qty: 1.0, unit: 'x100g', perInfo: '100g: 122 kkal | P 11.0g, K 10.0g, L 5.0g', kcal: 122, p: 11.0, c: 10.0, f: 5.0 },
            { name: 'Susu Kedelai Tanpa Gula (per 100ml)', qty: 2.5, unit: 'x100ml', perInfo: '100ml: 42 kkal | P 3.4g, K 2.8g, L 1.8g', kcal: 42, p: 3.4, c: 2.8, f: 1.8 }
          ],
          steps: 'Rebus edamame dalam air sedikit garam selama 5 menit, tiriskan, dan sajikan bersama susu kedelai dingin.'
        },
        {
          id: 's4', name: 'Apel Merah & Selai Kacang Murni', tags: ['budget'],
          ingredients: [
            { name: 'Apel Merah (per 1 buah ±150g)', qty: 1, unit: 'buah', perInfo: '1 buah: 78 kkal | P 0.4g, K 20.7g, L 0.3g', kcal: 78, p: 0.4, c: 20.7, f: 0.3 },
            { name: 'Selai Kacang Tanpa Gula (per 100g)', qty: 0.16, unit: 'x100g', perInfo: '100g: 588 kkal | P 25.0g, K 20.0g, L 50.0g', kcal: 588, p: 25.0, c: 20.0, f: 50.0 }
          ],
          steps: 'Iris apel merah tipis dan cocolkan dengan selai kacang murni sebagai camilan sore.'
        }
      ]
    };

    const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const DAY_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

