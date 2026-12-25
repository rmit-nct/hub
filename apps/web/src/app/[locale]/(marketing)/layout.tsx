import type React from 'react';
import Footer from '@/components/layouts/Footer';
import SiteBackground from '@/components/layouts/SiteBackground';
import Snowfall from '@/components/layouts/Snowfall';
import Navbar from '../navbar';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  return (
    <>
      <SiteBackground />
      <Snowfall />
      <Navbar hideMetadata />
      <div id="main-content" className="flex flex-col pt-16">
        {children}
      </div>
      <Footer />
    </>
  );
}
