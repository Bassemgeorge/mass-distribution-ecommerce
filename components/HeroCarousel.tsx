"use client";

import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination } from "swiper/modules";
import Image from "next/image";
import "swiper/css";
import "swiper/css/pagination";
import { useLanguage } from "@/context/LanguageContext";

const images = [
  "/hero/Shopping in comfort at home.png",
  "/hero/عامل توصيل.png",
  "/hero/شيف.png",
  "/hero/عامل فى  كافى.png",
];

export default function HeroCarousel() {
  const { dir } = useLanguage();
  return (
    // Swiper reads the direction once on mount, so remount it when the language direction changes
    <Swiper
      key={dir}
      dir={dir}
      modules={[Autoplay, Pagination]}
      autoplay={{
        delay: 4000,
        disableOnInteraction: false,
      }}
      pagination={{ clickable: true }}
      loop
      className="w-full h-full [--swiper-pagination-color:#ffffff] [--swiper-pagination-bullet-inactive-color:#ffffff]"
    >
      {images.map((image, index) => (
        <SwiperSlide key={index}>
          <div className="relative w-full h-full">
            <Image
              src={image}
              alt=""
              fill
              className="object-cover"
              priority={index === 0}
              sizes="100vw"
            />
          </div>
        </SwiperSlide>
      ))}
    </Swiper>
  );
}