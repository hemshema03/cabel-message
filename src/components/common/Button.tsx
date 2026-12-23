import type {ComponentPropsWithRef} from 'react';

type ButtonProps=ComponentPropsWithRef<'button'> & {variant?:'primary'|'secondary'|'danger'};
const variants={primary:'sv-button bg-sv-primary text-white',secondary:'sv-button border-sv-border bg-white text-sv-text',danger:'sv-button bg-sv-red text-white'};

export default function Button({variant,className,...props}:ButtonProps){
 const classes=[variant&&variants[variant],className].filter(Boolean).join(' ')||undefined;
 return <button className={classes} {...props}/>;
}
