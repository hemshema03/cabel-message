import type {ComponentPropsWithRef} from 'react';

export default function Dropdown({className,...props}:ComponentPropsWithRef<'select'>){
 // A native select keeps keyboard, touch and assistive technology support.
 // Some screens already provide their own arrow alongside appearance-none.
 const classes=[className,!className?.includes('appearance-none')&&'sv-dropdown'].filter(Boolean).join(' ')||undefined;
 return <select className={classes} {...props}/>;
}
