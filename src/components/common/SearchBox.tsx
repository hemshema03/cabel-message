import Input, {type InputProps} from './Input';

export default function SearchBox({type='text',...props}:InputProps){
 return <Input type={type} {...props}/>;
}
