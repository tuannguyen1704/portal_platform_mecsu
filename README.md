# MECSU Order Platform Portal

A modern system portal page built with React, Tailwind CSS, SCSS, and Framer Motion. This application provides a beautiful split-screen interface for accessing multiple order management systems.

## Features

- **Split-Screen Layout**: Left side features a hero section with animated graphics, right side displays platform selection cards
- **Interactive Cards**: Three platform cards with hover effects, animations, and smooth transitions
- **Framer Motion Animations**: Sequential fade-in animations, hover effects, and floating elements
- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices
- **Modern UI**: Glassmorphism effects, gradients, and clean typography

## Platform Systems

1. **ERP MSG** (order_system_type = 1) - https://erp.vercel.app
2. **Mecsu E-commerce** (order_system_type = 2) - https://ecom.vercel.app
3. **Varin Dealer** (order_system_type = 3) - https://dealer.vercel.app

## Tech Stack

- **React 19** - Functional components with hooks
- **Tailwind CSS v4** - Utility-first CSS framework
- **SCSS (Sass)** - Advanced styling with variables and mixins
- **Framer Motion** - Declarative animations
- **Lucide React** - Beautiful SVG icons
- **Vite** - Fast build tool and dev server

## Project Structure

```
portal-platform/
├── src/
│   ├── components/
│   │   └── Portal/
│   │       ├── index.js              # Component exports
│   │       ├── PlatformCard.jsx      # Platform card component
│   │       └── PortalPage.jsx        # Main portal page
│   ├── styles/
│   │   └── portal/
│   │       ├── _main.scss            # Main SCSS styles
│   │       ├── _variables.scss        # SCSS variables
│   │       └── index.scss            # SCSS entry point
│   ├── App.jsx                       # Main App component
│   ├── index.css                     # Global styles & Tailwind
│   └── main.jsx                      # React entry point
├── public/
│   └── favicon.svg
├── index.html                        # HTML template
├── package.json
├── tailwind.config.js                # Tailwind configuration
├── postcss.config.js                 # PostCSS configuration
├── vite.config.js                    # Vite configuration
└── eslint.config.js                  # ESLint configuration
```

## Installation & Setup

### Prerequisites

- Node.js 18+ and npm

### Step 1: Install Dependencies

```bash
npm install
```

### Step 2: Run Development Server

```bash
npm run dev
```

The application will be available at `http://localhost:5173`

### Step 3: Build for Production

```bash
npm run build
```

### Step 4: Preview Production Build

```bash
npm run preview
```

## Development

### Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build optimized production bundle
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint for code quality

## Components

### PortalPage

Main component that renders the split-screen layout with hero section and platform cards.

**Location**: `src/components/Portal/PortalPage.jsx`

### PlatformCard

Reusable card component for each platform system with icon, title, description, and navigation.

**Location**: `src/components/Portal/PlatformCard.jsx`

**Props**:
- `type` (string): Card type ('erp', 'ecommerce', 'dealer')
- `title` (string): Platform title
- `description` (string): Platform description
- `url` (string): Redirect URL
- `index` (number): Animation delay index
- `onNavigate` (function): Navigation handler

## Styling

The project uses a combination of:

- **Tailwind CSS** - For layout, spacing, and utility classes
- **SCSS** - For component-specific styles and custom animations
- **Framer Motion** - For declarative animations and transitions

### Adding Custom Styles

1. Add SCSS variables in `src/styles/portal/_variables.scss`
2. Add component styles in `src/styles/portal/_main.scss`
3. Import Tailwind utilities as needed in components

## Customization

### Changing Platform URLs

Edit the `platforms` array in `src/components/Portal/PortalPage.jsx`:

```javascript
const platforms = [
  {
    type: 'erp',
    title: 'ERP MSG',
    description: 'Your description here',
    url: 'https://your-erp-url.com',
    orderSystemType: 1,
  },
  // ... other platforms
];
```

### Adding New Platforms

1. Add a new entry to the `platforms` array
2. Add card variant styles in SCSS (e.g., `platform-card--newplatform`)
3. Update the icon and color logic in `PlatformCard.jsx`

### Modifying Colors

Update the gradient background in:
- `src/index.css` - Global background
- `src/components/Portal/PortalPage.jsx` - Hero section gradient
- `src/styles/portal/_main.scss` - Card hover gradients

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Performance

- Optimized bundle size (~320 KB JS, ~22 KB CSS)
- Code splitting and tree shaking
- Efficient animations with GPU acceleration
- Lazy loading ready

## License

Private - MECSU Internal Use Only

## Support

For technical support, contact the MECSU development team.
