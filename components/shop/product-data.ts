import { Flower2, Leaf, Droplets, Sun, LucideIcon } from "lucide-react";

export interface Product {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  longDescription?: string;
  price: number;
  originalPrice?: number;
  image: string;
  gallery?: string[];
  icon: LucideIcon;
  badge?: string;
  category: string;
  rating: number;
  reviews: number;
  features?: string[];
  specifications?: Record<string, string>;
  components?: string[];
  stock?: number;
  inStock: boolean;
}

// Sample products for immersive/3D experiences
export const products: Product[] = [
  {
    id: "orchid-kit-pro",
    name: "Orchid Care Kit Pro",
    subtitle: "Complete care solution",
    description:
      "Everything you need to nurture your orchids to perfection. Professional-grade tools and nutrients.",
    price: 149.99,
    originalPrice: 199.99,
    image: "/images/shop/orchid-kit-1.jpg",
    gallery: [
      "/images/shop/orchid-kit-1.jpg",
      "/images/shop/orchid-kit-2.jpg",
      "/images/shop/orchid-kit-3.jpg",
    ],
    icon: Flower2,
    badge: "Best Seller",
    category: "Kits",
    rating: 4.9,
    reviews: 128,
    features: [
      "Professional tools",
      "Organic nutrients",
      "Care guide included",
      "30-day guarantee",
    ],
    specifications: {
      Weight: "2.5 kg",
      Contents: "15 items",
      Coverage: "Up to 20 plants",
    },
    stock: 25,
    inStock: true,
  },
  {
    id: "smart-sensor",
    name: "Smart Plant Sensor",
    subtitle: "IoT monitoring system",
    description:
      "Monitor soil moisture, light, and temperature with real-time mobile alerts.",
    price: 79.99,
    image: "/images/shop/sensor-1.jpg",
    gallery: ["/images/shop/sensor-1.jpg", "/images/shop/sensor-2.jpg"],
    icon: Leaf,
    badge: "New",
    category: "Electronics",
    rating: 4.7,
    reviews: 85,
    features: [
      "Bluetooth connectivity",
      "7-day battery life",
      "iOS & Android app",
    ],
    stock: 50,
    inStock: true,
  },
  {
    id: "premium-fertilizer",
    name: "Premium Orchid Fertilizer",
    subtitle: "Bloom booster formula",
    description:
      "Specially formulated nutrients for vibrant blooms and healthy roots.",
    price: 34.99,
    image: "/images/shop/fertilizer-1.jpg",
    gallery: ["/images/shop/fertilizer-1.jpg"],
    icon: Droplets,
    category: "Nutrients",
    rating: 4.8,
    reviews: 203,
    features: [
      "Organic ingredients",
      "Slow-release formula",
      "Safe for all orchids",
    ],
    stock: 100,
    inStock: true,
  },
  {
    id: "grow-light",
    name: "LED Grow Light",
    subtitle: "Full spectrum lighting",
    description:
      "Professional LED grow light with adjustable spectrum for optimal growth.",
    price: 119.99,
    originalPrice: 149.99,
    image: "/images/shop/light-1.jpg",
    gallery: ["/images/shop/light-1.jpg", "/images/shop/light-2.jpg"],
    icon: Sun,
    badge: "Sale",
    category: "Lighting",
    rating: 4.6,
    reviews: 67,
    features: [
      "Full spectrum",
      "Timer included",
      "Energy efficient",
      "Silent operation",
    ],
    stock: 15,
    inStock: true,
  },
];

export function getProductById(id: string): Product | undefined {
  return products.find((product) => product.id === id);
}

export function getProductsByCategory(category: string): Product[] {
  return products.filter((product) => product.category === category);
}
