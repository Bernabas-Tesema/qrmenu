import { Waves, Landmark, Droplets, Music, Mountain, Sun } from 'lucide-react';

export const ABOUT_PAGE_INTRO =
  'Welcome to Daros International Hotel, a luxurious haven located in the vibrant city of Arbaminch, Ethiopia. Nestled in the Southern Region of Ethiopia, Arbaminch is known for its stunning natural beauty and rich cultural heritage, serving as a gateway to some of the most breathtaking landscapes in the country. Our hotel is designed to provide an unparalleled experience of calm and elegance, making it the perfect retreat for discerning travelers.';

export const ABOUT_PAGE_CITY =
  'Arbaminch City, Ethiopia — often referred to as Arbaminch — is situated in the south region of Ethiopia. The city is recognized as a place of peace, offering a serene environment that enhances the experience of every visitor.';

export const ABOUT_PAGE_FEATURES = [
  {
    id: 'lakes',
    title: 'Lakes',
    icon: 'waves',
    image:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=800&h=500&fit=crop',
    text: 'Arbaminch is uniquely positioned between two prominent lakes, Lake Chamo and Lake Abaya. These lakes are renowned for their diverse wildlife, including the famous crocodiles of Lake Chamo, and offer exceptional birdwatching opportunities.',
  },
  {
    id: 'god-bridge',
    title: 'God Bridge',
    icon: 'landmark',
    image:
      'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800&h=500&fit=crop',
    text: 'The scenic God Bridge connects the two lakes, providing visitors with breathtaking views and perfect spots for photography. Its picturesque surroundings make it a popular destination for both tourists and locals alike.',
  },
  {
    id: 'springs',
    title: 'Natural Springs',
    icon: 'droplets',
    image:
      'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?w=800&h=500&fit=crop',
    text: 'The city is home to more than 40 natural springs, enhancing its reputation for beauty and providing a refreshing source of water for both residents and visitors.',
  },
  {
    id: 'culture',
    title: 'Cultural Diversity',
    icon: 'music',
    image:
      'https://images.unsplash.com/photo-1523805009345-7448845a9e53?w=800&h=500&fit=crop',
    text: 'The area is inhabited by a diverse range of communities, each contributing to the rich cultural tapestry of the region. Traditional music, dance, and crafts play integral roles in the local culture.',
  },
  {
    id: 'nature',
    title: 'Natural Attractions',
    icon: 'mountain',
    image:
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=500&fit=crop',
    text: 'Surrounded by lush hills and valleys, Arbaminch offers numerous opportunities for hiking, trekking, and exploring the natural beauty of the Ethiopian highlands. Nearby, Nechisar National Park boasts unique landscapes and a variety of wildlife.',
  },
  {
    id: 'climate',
    title: 'Climate',
    icon: 'sun',
    image:
      'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800&h=500&fit=crop',
    text: 'The city enjoys a mild climate, making it a pleasant destination year-round. The lush greenery and fertile land support agriculture, enhancing the local economy.',
  },
] as const;

export const ABOUT_FEATURE_ICONS = {
  waves: Waves,
  landmark: Landmark,
  droplets: Droplets,
  music: Music,
  mountain: Mountain,
  sun: Sun,
} as const;
