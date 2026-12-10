import Image from 'next/image';
import clsx from 'classnames'

export const Logo = ({
  className,
  classNameLogo,
  classNameText,
  inline = true
}) => {
  return (
    <div className={`flex items-center relative gap-1 ${className}`}>
      <img 
        src="/logo-partylens.png" // Assure-toi de renommer ton image ainsi dans le dossier /public
        alt="PartyLens Logo"
        className={clsx("w-32 h-auto object-contain", classNameLogo)}
      />
      <h1 className={clsx("font-title text-accent-pink text-6xl", classNameText)}>Partylens</h1>
    </div>
  );
}
