import clsx from 'classnames'

export const Logo = ({
  className,
  classNameLogo,
  classNameText,

}) => {
  return (
    <div className={`party-logo flex items-center relative gap-1 ${className || ''}`}>
      <img 
        src="/logo-partylens.png" // Assure-toi de renommer ton image ainsi dans le dossier /public
        alt=""
        className={clsx("w-32 h-auto object-contain", classNameLogo)}
      />
      <span className={clsx("font-title text-accent-pink text-6xl", classNameText)}>PartyLens</span>
    </div>
  );
}
