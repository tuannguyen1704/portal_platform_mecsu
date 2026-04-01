import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

/**
 * PlatformCard Component
 * Displays an interactive card for each platform system
 * 
 * @param {Object} props
 * @param {string} props.type - Card type: 'erp', 'ecommerce', or 'dealer'
 * @param {string} props.title - Platform title
 * @param {string} props.description - Platform description
 * @param {string} props.url - Redirect URL when clicked
 * @param {number} props.index - Index for staggered animation
 * @param {Function} props.onNavigate - Navigation handler
 */
const PlatformCard = ({ type, title, description, url, path, index, onNavigate }) => {
  
  const handleClick = () => {
    if (onNavigate) {
      onNavigate(url, path);
    } else {
      window.location.href = url;
    }
  };

  // Split title into letters for animation
  const titleLetters = title.split('').map((char, i) => ({
    char,
    key: `${char}-${i}`,
  }));

  // Card container animation
  const cardVariants = {
    hidden: {
      opacity: 0,
      y: 30,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        delay: 0.6 + index * 0.12,
        ease: [0.25, 0.46, 0.45, 0.94],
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
        delay: 0.7 + index * 0.12 + i * 0.04,
        ease: [0.25, 0.46, 0.45, 0.94],
      },
    }),
  };

  // Description fade in
  const descriptionVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        duration: 0.4,
        delay: 1.0 + index * 0.12,
        ease: 'easeOut',
      },
    },
  };

  const iconVariants = {
    rest: { scale: 1 },
    hover: { 
      scale: 1.1,
      transition: { duration: 0.3, type: "spring", stiffness: 300 }
    },
  };

  const arrowVariants = {
    rest: { x: 0, opacity: 0.5 },
    hover: { 
      x: 4,
      opacity: 1,
      transition: { duration: 0.3 }
    },
  };

  return (
    <motion.div
      className={`platform-card platform-card--${type}`}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      whileHover={{ 
        y: -4,
        transition: { duration: 0.3 }
      }}
      whileTap={{ 
        scale: 0.98,
        transition: { duration: 0.1 }
      }}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          handleClick();
        }
      }}
      style={{ 
        cursor: 'pointer',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div className="platform-card__content">
        {/* Icon */}
        <motion.div
          className="platform-card__icon"
          variants={iconVariants}
          initial="rest"
          whileHover="hover"
        >
          {getIcon(type)}
        </motion.div>

        {/* Info */}
        <motion.div
          className="platform-card__info flex-1"
          variants={descriptionVariants}
          initial="hidden"
          animate="visible"
        >
          <h3 className="platform-card__title font-semibold mb-1">
            <span className="inline-flex flex-wrap">
              {titleLetters.map((letter, i) => (
                <motion.span
                  key={letter.key}
                  custom={i}
                  variants={letterVariants}
                  initial="hidden"
                  animate="visible"
                  className="inline-block"
                >
                  {letter.char}
                </motion.span>
              ))}
            </span>
          </h3>
          <p className="platform-card__description text-sm">
            {description}
          </p>
        </motion.div>

        {/* Arrow */}
        <motion.div
          className="platform-card__arrow"
          variants={arrowVariants}
          initial="rest"
          whileHover="hover"
        >
          <ArrowRight size={24} />
        </motion.div>
      </div>
    </motion.div>
  );
};

/**
 * Get icon component based on platform type
 */
const getIcon = (type) => {
  const iconProps = { size: 28 };
  
  switch (type) {
    case 'erp':
      return (
        <svg {...iconProps} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
          <path d="M2 17l10 5 10-5" />
          <path d="M2 12l10 5 10-5" />
        </svg>
      );
    case 'ecommerce':
      return (
        <svg {...iconProps} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="9" cy="21" r="1" />
          <circle cx="20" cy="21" r="1" />
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </svg>
      );
    case 'dealer':
      return (
        <svg {...iconProps} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    default:
      return null;
  }
};

export default PlatformCard;
