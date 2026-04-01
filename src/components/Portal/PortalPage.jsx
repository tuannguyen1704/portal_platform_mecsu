import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Bot, ShoppingCart, Users } from 'lucide-react';
import PlatformCard from './PlatformCard';

/**
 * PortalPage Component
 * Main entry point with animated hero and platform selection
 */
const PortalPage = () => {
  const [selectedPlatform, setSelectedPlatform] = useState(null);

  // Main title animation text
  const mainTitle = 'MECSU Portal';
  const mainTitleLetters = mainTitle.split('').map((char, i) => ({
    char,
    key: `${char}-${i}`,
  }));

  // Subtitle animation text
  const subtitle = 'Select a Platform';
  const subtitleLetters = subtitle.split('').map((char, i) => ({
    char,
    key: `${char}-${i}`,
  }));

  // Hero container animation
  const heroVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        duration: 0.3,
        ease: 'easeOut',
      },
    },
  };

  // Letter animation variants (blur + slide up)
  const letterVariants = {
    hidden: { opacity: 0, y: 20, filter: 'blur(6px)' },
    visible: (i) => ({
      opacity: 1,
      y: 0,
      filter: 'blur(0px)',
      transition: {
        duration: 0.4,
        delay: i * 0.05,
        ease: [0.25, 0.46, 0.45, 0.94],
      },
    }),
  };

  // Platform data
  const platforms = [
    {
      orderSystemType: 'ERP',
      type: 'erp',
      title: 'ERP System',
      description: 'Manage orders, inventory, and business operations',
      url: 'https://erp-msg.vercel.app/login',
      path: '/erp',
      icon: Bot,
    },
    {
      orderSystemType: 'Ecommerce',
      type: 'ecommerce',
      title: 'E-Commerce',
      description: 'Online store and customer order management',
      url: 'https://mecsuecom.vercel.app/overview',
      path: '/ecommerce',
      icon: ShoppingCart,
    },
    {
      orderSystemType: 'Dealer',
      type: 'dealer',
      title: 'Dealer Portal',
      description: 'Partner dealer order and distribution management',
      url: 'https://varin-dealer.vercel.app/',
      path: '/dealer',
      icon: Users,
    },
  ];

  // Handle platform navigation — update URL bar to show platform path
  const handleNavigate = (url, path) => {
    window.history.pushState({ platform: url }, '', path);
    setSelectedPlatform(url);
  };

  // Handle back to portal — restore URL
  const handleBack = () => {
    window.history.pushState({}, '', '/');
    setSelectedPlatform(null);
  };

  // Back button visibility — wheel event bubbles from iframe
  const [showBack, setShowBack] = useState(true);
  const hideTimer = useRef(null);

  const hideButton = () => {
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setShowBack(false), 800);
  };

  const showButton = () => {
    clearTimeout(hideTimer.current);
    setShowBack(true);
  };

  useEffect(() => {
    const onWheel = () => {
      showButton();
      hideButton();
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  // Handle direct navigation to platform path (e.g. /erp, /dealer)
  useEffect(() => {
    const pathMap = {};
    platforms.forEach((p) => { pathMap[p.path] = p.url; });

    const pathname = window.location.pathname;
    if (pathMap[pathname]) {
      setSelectedPlatform(pathMap[pathname]);
    }
  }, []);

  // Handle browser back button
  useEffect(() => {
    const onPopState = () => {
      const pathname = window.location.pathname;
      const platform = platforms.find((p) => p.path === pathname);
      if (platform) {
        setSelectedPlatform(platform.url);
      } else {
        setSelectedPlatform(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Selection section animation
  const selectionVariants = {
    hidden: { opacity: 0, x: 30 },
    visible: {
      opacity: 1,
      x: 0,
      transition: {
        duration: 0.6,
        delay: 0.2,
        ease: 'easeOut',
      },
    },
  };

  // Feature badges animation
  const features = [
    'Unified Access',
    'Real-time Sync',
    'Smart Analytics',
  ];

  const featureVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: (i) => ({
      opacity: 1,
      y: 0,
      transition: {
        delay: 0.5 + i * 0.1,
        duration: 0.4,
        ease: 'easeOut',
      },
    }),
  };

  return (
    selectedPlatform ? (
      <div className="portal-fullscreen">
        {/* Back button */}
        <button
          className="portal-fullscreen__back"
          onClick={handleBack}
          style={{
            opacity: showBack ? '1' : '0',
            pointerEvents: showBack ? 'auto' : 'none',
            transition: 'opacity 0.4s ease',
          }}
        >
          ← Back to Portal
        </button>

        {/* Full-screen iframe */}
        <div className="portal-fullscreen__frame">
          <iframe
            src={selectedPlatform}
            title="Embedded Application"
            style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
            loading="lazy"
          />
        </div>
      </div>
    ) : (
    <div className="portal-container min-h-screen flex">
      {/* Left Side - Hero Section */}
      <motion.div
        className="portal-hero flex-1"
        variants={heroVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div
          className="portal-hero__content"
          variants={heroVariants}
        >
          {/* Title - Letter by letter animation */}
          <motion.h1
            className="portal-hero__title text-4xl md:text-5xl font-bold text-white mb-6"
            initial="hidden"
            animate="visible"
          >
            <span className="inline-flex flex-wrap">
              {mainTitleLetters.map((letter, i) => (
                <motion.span
                  key={letter.key}
                  custom={i}
                  variants={letterVariants}
                  className="inline-block"
                  style={{ whiteSpace: letter.char === ' ' ? 'pre' : 'normal' }}
                >
                  {letter.char === ' ' ? '\u00A0' : letter.char}
                </motion.span>
              ))}
            </span>
          </motion.h1>

          {/* Description */}
          <motion.p
            className="portal-hero__description text-lg md:text-xl mb-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8, duration: 0.5 }}
          >
            Access all your order management systems in one centralized portal.
          </motion.p>

          {/* Feature badges */}
          <motion.div
            className="flex flex-wrap gap-3 justify-center"
            initial="hidden"
            animate="visible"
          >
            {features.map((feature, i) => (
              <motion.div
                key={feature}
                className="px-4 py-2 rounded-full text-sm font-medium text-white/80 bg-white/5 backdrop-blur-md border border-white/10"
                custom={i}
                variants={featureVariants}
              >
                {feature}
              </motion.div>
            ))}
          </motion.div>

          {/* Decorative glow */}
          <motion.div
            className="portal-hero__decoration mt-8"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1.2, duration: 0.8 }}
          />
        </motion.div>
      </motion.div>

      {/* Right Side - Platform Selection */}
      <motion.div
        className="portal-selection flex-1"
        variants={selectionVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Header */}
        <motion.div
              className="portal-selection__header mb-8"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4, ease: 'easeOut' }}
            >
              {/* Title - Letter by letter */}
              <h2 className="portal-selection__title text-3xl font-bold mb-2 overflow-hidden">
                <span className="inline-flex flex-wrap">
                  {subtitleLetters.map((letter, i) => (
                    <motion.span
                      key={letter.key}
                      custom={i}
                      variants={letterVariants}
                      className="inline-block"
                      style={{ whiteSpace: letter.char === ' ' ? 'pre' : 'normal' }}
                    >
                      {letter.char === ' ' ? '\u00A0' : letter.char}
                    </motion.span>
                  ))}
                </span>
              </h2>
              <motion.p
                className="portal-selection__subtitle text-base"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.0, duration: 0.5 }}
              >
                Select a system to access your orders and manage operations
              </motion.p>
            </motion.div>

            {/* Platform Cards */}
            <div className="portal-selection__cards">
              {platforms.map((platform, index) => (
                <PlatformCard
                  key={platform.orderSystemType}
                  type={platform.type}
                  title={platform.title}
                  description={platform.description}
                  url={platform.url}
                  path={platform.path}
                  index={index}
                  onNavigate={handleNavigate}
                />
              ))}
            </div>

            {/* Footer hint */}
            <motion.div
              className="portal-selection__footer mt-8 text-center text-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.8, duration: 0.5 }}
            >
              <p>Click on any platform card to navigate to the system</p>
            </motion.div>
      </motion.div>
    </div>
    )
  );
};

export default PortalPage;
