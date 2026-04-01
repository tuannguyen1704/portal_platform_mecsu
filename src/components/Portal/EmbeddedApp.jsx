/**
 * EmbeddedApp Component
 * Renders an external application inside an iframe
 * @param {string} url - External application URL to embed
 */
const EmbeddedApp = ({ url }) => {
  return (
    <iframe
      src={url}
      title="Embedded Application"
      style={{
        width: '100%',
        height: '100%',
        border: 'none',
        borderRadius: 'inherit',
      }}
      allow="cross-origin-isolated"
      loading="lazy"
    />
  );
};

export default EmbeddedApp;
