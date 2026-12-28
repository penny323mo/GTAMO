import {buildForm,type Form} from './curb-forms.ts'

self.onmessage=({data:form}:MessageEvent<Form>)=>{
 const transfer:ArrayBuffer[]=[]
 const parts=buildForm(form,transfer)
 self.postMessage({form,parts},{transfer})
}
