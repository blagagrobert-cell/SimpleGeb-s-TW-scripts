// Run the production pacing gate without sleeping between synthetic responses.
module.exports=function requestClock(){
    let now=0;
    return {clock:()=>now,wait:ms=>{now+=ms;}};
};
